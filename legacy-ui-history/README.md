# Rise AI UI history

These files preserve earlier interface versions for recovery. Keep them separate from the production tree.

- css/ contains 60 historical stylesheets grouped by snapshot.
- source-artwork/ contains two React sources, the PR 37 QA report and the U7 A.2.1 SVG. The QA report refers to historical evidence outside this collection.
- technical-docs/ contains four original documents for UI14B, UI15B and UI15C.

This snapshot extends the [previous archive](https://github.com/TronkIshere/rise-ai/tree/0c381349cdfabb5fe530ba0019d146daf0b54c52) and its [source packages](../legacy-source-packages/).

## Recovery

From a clone containing this commit, export the original blobs with Git archive. Run the following in Git Bash from the repository root, using a fresh empty destination.

```sh
mkdir recovered-ui
git archive archive/final-local-source-20261226 legacy-ui-history | tar -xf - -C recovered-ui
cd recovered-ui/legacy-ui-history
sha256sum -c SHA256SUMS
```

Check all 68 hashes before reuse. The paths in SHA256SUMS are relative to this directory. To recover a single file without checkout filters, use git cat-file blob with the archive commit and full repository path, redirecting its bytes in Git Bash.
