/*
 * Check what `npm publish` would put in the package.
 *
 * The `files` list in package.json decides it. Without that list, npm packs every file .gitignore
 * doesn't exclude, untracked directories in the publisher's checkout included, which is how v1.2.1
 * went out at 314 MB. These tests fail if the list stops excluding the rest of the repository, or
 * stops including a file the library needs at runtime.
 */

const { execFileSync } = require('child_process');
const path = require('path');

const chai = require('chai');

const expect = chai.expect;

const REPO_ROOT = path.resolve(__dirname, '..');

// The directories in package.json's `files` list, plus the files npm adds to every package or that
// the list names. Anything else in the package is a mistake.
const PACKAGED_DIRECTORIES = ['src/', 'bin/', 'context/'];
const PACKAGED_FILES = ['package.json', 'README.md', 'LICENSE', 'CHANGELOG.md', 'CITATION.cff'];

describe('The npm package', function () {
  // `npm pack --dry-run` lists the files without writing a tarball or touching the network.
  this.timeout(60000);

  let packedFiles;
  before(function () {
    const output = execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    packedFiles = JSON.parse(output)[0].files.map(file => file.path);
  });

  it('should contain only the library, its contexts and top-level documentation', function () {
    const unexpected = packedFiles.filter(
      file =>
        !PACKAGED_FILES.includes(file) && !PACKAGED_DIRECTORIES.some(dir => file.startsWith(dir)),
    );
    expect(unexpected, 'files outside the `files` list in package.json').to.be.empty;
  });

  it('should contain every tracked file in src/, bin/ and context/', function () {
    // An untracked file inside these directories would also be packed, which is why RELEASE.md
    // says to publish from a clean checkout; this only checks that nothing tracked is left out.
    const tracked = execFileSync('git', ['ls-files', ...PACKAGED_DIRECTORIES], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    })
      .split('\n')
      .filter(Boolean);

    expect(tracked).to.include('src/index.js');
    expect(packedFiles).to.include.members(tracked);
    expect(packedFiles).to.include.members(PACKAGED_FILES);
  });

  it("should contain the entry point and binaries that package.json names", function () {
    const packageJSON = require('../package.json');
    expect(packedFiles).to.include(packageJSON.main);
    for (const binary of Object.values(packageJSON.bin)) {
      expect(packedFiles).to.include(binary);
    }
  });
});
