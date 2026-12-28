$ErrorActionPreference = 'Continue'
Set-Location (Split-Path -Parent $PSScriptRoot)
function Run([string]$Program, [string[]]$Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed (exit $LASTEXITCODE)." }
}
function Refresh-Path {
    $env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User") + ";" + $env:Path
}
function Ensure-Tool([string]$Command, [string]$Package) {
    if (Get-Command $Command -ErrorAction SilentlyContinue) { return }
    if (!(Get-Command winget -ErrorAction SilentlyContinue)) {
        throw "Install $Package from its official site, then rerun this launcher. Windows Package Manager (winget) was not found."
    }
    if ((Read-Host "$Package is required. Install from Windows Package Manager? (Y/N)") -notmatch '^[yY]$') { throw 'Installation cancelled.' }
    Run winget @('install','--id',$Package,'--exact','--source','winget')
    Refresh-Path
    if (!(Get-Command $Command -ErrorAction SilentlyContinue)) { throw "Close this window and reopen the launcher after $Package installs." }
}
function Add-StudioFiles {
    # Never add local session profiles, song drafts, files selected as backgrounds,
    # API keys, certificates or unrelated files from the user's PC.
    $files = @('.github','src','scripts','tests','.gitignore','package.json','package-lock.json','README.md','LICENSE-NOTICE.txt','START_STUDIO.bat','INSTALL_AND_BUILD.bat','SETUP_GITHUB.bat','PUBLISH_RELEASE.bat')
    Run git (@('add','-A','--') + $files)
}
function Get-StudioVersion {
    $version = (Get-Content package.json -Raw | ConvertFrom-Json).version
    if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Use a stable x.y.z version in package.json.' }
    return $version
}
function Get-RepoLogin {
    $status = & gh auth status --hostname github.com 2>&1
    if ($LASTEXITCODE -ne 0) {
        Write-Host 'Sign into GitHub in your usual browser (Google sign-in is supported).'
        Run gh @('auth','login','--hostname','github.com','--git-protocol','https','--web','--scopes','workflow') | Out-Host
    }
    $status = & gh auth status --hostname github.com 2>&1
    if (($status -join [Environment]::NewLine) -notmatch "Token scopes:.*'workflow'") {
        Write-Host 'Authorizing GitHub Actions workflow publication.'
        Run gh @('auth','refresh','--hostname','github.com','--scopes','workflow') | Out-Host
    }
    $login = (& gh api user --jq '.login').Trim()
    if ($LASTEXITCODE -ne 0 -or $login -notmatch '^[a-zA-Z0-9-]+$') { throw 'Could not identify the authenticated GitHub account.' }
    Run gh @('auth','setup-git','--hostname','github.com') | Out-Host
    return $login
}
