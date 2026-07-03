Commit and GitHub Instructions

If you want to create a local git commit for the new `PRODUCT_SPEC.md` and optionally push to GitHub, run these commands in PowerShell from `c:\nova\clipador`:

```powershell
# Initialize repo if needed
if (-not (Test-Path .git)) { git init }
# Add and commit
git add PRODUCT_SPEC.md
git commit -m "Add PRODUCT_SPEC.md - product & technical spec"
# (Optional) add remote and push
# git remote add origin <your-repo-url>
# git branch -M main
# git push -u origin main
```

Create GitHub issues from the document (manual flow):
1. Open GitHub Issues in your repo.
2. Create issues for major sections, e.g.:
   - "[SPEC] Implement Transcription & Scoring service"
   - "[SPEC] Implement Vision layout and split-screen"
   - "[SPEC] Implement Captions and Retention UI"
   - "[SPEC] Implement Jump-cut audio editor"
3. Copy relevant sections from `PRODUCT_SPEC.md` into the issue description, add labels and estimates.

If you want, I can generate a set of issue templates (Markdown files) from `PRODUCT_SPEC.md` for direct import or to paste into GitHub issues. Tell me to proceed and I will create them under `clipador/.github/ISSUE_TEMPLATES/`.
