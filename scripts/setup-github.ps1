. "$PSScriptRoot/publish-common.ps1"
try {
    Ensure-Tool git 'Git.Git'
    Ensure-Tool gh 'GitHub.cli'
    $login = Get-RepoLogin
    $repo = "$login/suno-studio-xeneon-edge"
    $url = "https://github.com/$repo"
    Write-Host ""
    Write-Host "This publishes the Studio SOURCE CODE to the PUBLIC repository:"
    Write-Host $url -ForegroundColor Cyan
    Write-Host "No Suno/ChatGPT logins, drafts, wallpaper videos or tokens are included."
    if ((Read-Host 'Continue and publish? (Y/N)') -notmatch '^[yY]$') { throw 'Cancelled.' }
    if (!(Test-Path .git)) {
        Run git @('init','-b','main')
        $id = (& gh api user --jq '.id').Trim()
        if ($LASTEXITCODE -ne 0 -or $id -notmatch '^\d+$') { throw 'Could not get GitHub account ID.' }
        Run git @('config','user.name',$login)
        Run git @('config','user.email',"$id+$login@users.noreply.github.com")
    }
    $branch = (& git branch --show-current).Trim()
    if ($branch -ne 'main') { throw 'Open the Studio project on its main branch.' }
    $origin = & git remote get-url origin 2>$null
    if ($LASTEXITCODE -eq 0) {
        if ($origin -notin @($url, "$url.git")) { throw 'This folder is connected to another repository. Nothing was pushed.' }
    } else { $origin = $null }
    Add-StudioFiles
    & git diff --cached --quiet
    if ($LASTEXITCODE -eq 1) { Run git @('commit','-m','Set up AeroNation Studio with automatic GitHub updates') }
    elseif ($LASTEXITCODE -ne 0) { throw 'Could not check staged source files.' }
    $existing = & gh repo view $repo --json isEmpty,visibility 2>$null
    if ($LASTEXITCODE -ne 0) {
        if ($origin) { throw 'Repository could not be accessed; check GitHub permissions.' }
        Run gh @('repo','create',$repo,'--public','--source','.','--remote','origin','--push','--description','Touch-first Windows music studio for Corsair XENEON EDGE')
    } else {
        $info = $existing | ConvertFrom-Json
        if ($info.visibility -ne 'PUBLIC') { throw 'The existing repository is private. Choose a public update repository first.' }
        if (!$origin) {
            if (!$info.isEmpty) { throw 'That repository already contains files. Clone it or choose a clean project folder instead of overwriting.' }
            Run git @('remote','add','origin',"$url.git")
        }
        Run git @('push','-u','origin','main')
    }
    $verified = (& gh repo view $repo --json visibility,url --jq '.visibility + " " + .url').Trim()
    if ($LASTEXITCODE -ne 0 -or $verified -notmatch '^PUBLIC ') { throw 'Repository publication could not be verified.' }
    Write-Host "Repository verified: $verified" -ForegroundColor Green
    $tag = "v$(Get-StudioVersion)"
    $remoteTag = & git ls-remote --tags origin "refs/tags/$tag"
    if ($LASTEXITCODE -ne 0) { throw 'Could not check the release tag.' }
    if (!$remoteTag) {
        & git show-ref --verify --quiet "refs/tags/$tag"
        if ($LASTEXITCODE -ne 0) { Run git @('tag',$tag) }
        Run git @('push','origin',"refs/tags/$tag")
        Write-Host "GitHub Actions is building $tag. Watch the Actions tab; the installer will appear under Releases."
    } else { Write-Host "$tag is already tagged. Check the Actions or Releases page." }
    Start-Process "$url/actions"
    Write-Host "Download your first Windows installer when the release succeeds: $url/releases/latest"
    Write-Host 'Use PUBLISH_RELEASE.bat for future versions.'
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}
