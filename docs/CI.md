# CI configuration

The Tests workflow runs `npm test` and `npm run demo` independently on Node.js 22
and 24, with a ten-minute job timeout and read-only repository contents permission.
There are no npm dependencies to install or cache. Checkout credentials are not
persisted. The workflow runs on push and pull request; it performs no publishing.

Actions were resolved from the official release pages during local preparation:

| Action | Release | Full commit |
| --- | --- | --- |
| actions/checkout | [v7.0.1](https://github.com/actions/checkout/releases/tag/v7.0.1) | [3d3c42e5aac5ba805825da76410c181273ba90b1](https://github.com/actions/checkout/commit/3d3c42e5aac5ba805825da76410c181273ba90b1) |
| actions/setup-node | [v7.2.0](https://github.com/actions/setup-node/releases/tag/v7.2.0) | [8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce](https://github.com/actions/setup-node/commit/8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce) |

The actions use a Node.js 24 runtime independently of the test matrix. Setup-node
documents runner v2.327.1 or later; use current GitHub-hosted Ubuntu runners for this
workflow. See the [official setup-node documentation](https://github.com/actions/setup-node/blob/v7.2.0/README.md).
Pin updates require another release/commit verification and a CI run; a tag comment
alone is not verification. Pinning does not constitute a source security audit.

The README badge links to GitHub's actual workflow status and is not evidence that
unpublished local changes have passed CI. See `VALIDATION.md` for local checks and
remaining validation gaps.
