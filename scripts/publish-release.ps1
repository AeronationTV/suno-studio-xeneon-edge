. "$PSScriptRoot/publish-common.ps1"
try {
    foreach ($command in @('git','gh','npm')) {
        if (!(Get-Command $command -ErrorAction SilentlyContinue)) { throw "$command is required. Run SETUP_GITHUB.bat first and install Node.js LTS." }
    }
    if (!(Test-Path .git)) { throw 'Run SETUP_GITHUB.bat first or use your cloned repository.' }
    $login = Get-RepoLogin
    $repo = "$login/suno-studio-xeneon-edge"
    $url = "https://github.com/$repo"
    $origin = (& git remote get-url origin).Trim()
    if ($LASTEXITCODE -ne 0 -or $origin -notin @($url,"$url.git")) { throw 'Unexpected repository. Run setup first with the correct GitHub account.' }
    if ((& git branch --show-current).Trim() -ne 'main') { throw 'Publish only from the main branch.' }
    $visibility = (& gh repo view $repo --json visibility --jq '.visibility').Trim()
    if ($LASTEXITCODE -ne 0 -or $visibility -ne 'PUBLIC') { throw 'The release repository is not public or not accessible.' }
    $old = Get-StudioVersion
    $next = Read-Host "Current version $old. Enter a higher version (e.g. 1.6.1)"
    if ($next -notmatch '^\d+\.\d+\.\d+$' -or [version]$next -le [version]$old) { throw 'Choose a higher stable version number.' }
    $tag = "v$next"
    $remoteTag = & git ls-remote --tags origin "refs/tags/$tag"
    if ($LASTEXITCODE -ne 0 -or $remoteTag) { throw 'That tag already exists or GitHub is unavailable.' }
    & git show-ref --verify --quiet "refs/tags/$tag"
    if ($LASTEXITCODE -eq 0) { throw 'That tag already exists locally.' }
    if ((Read-Host "Publish $tag to $url and deliver it to installed apps? (Y/N)") -notmatch '^[yY]$') { throw 'Cancelled.' }
    Run npm @('version',$next,'--no-git-tag-version','--ignore-scripts')
    Run npm @('test')
    Add-StudioFiles
    Run git @('commit','-m',"Release $tag")
    Run git @('push','origin','main')
    Run git @('tag',$tag)
    Run git @('push','origin',"refs/tags/$tag")
    Write-Host "Release build queued. Track it on GitHub Actions." -ForegroundColor Green
    Start-Process "$url/actions"
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    Write-Host 'If the version was bumped before an error, inspect package.json and Git status before retrying.'
    exit 1
}
