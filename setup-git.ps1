# Git Setup for Procure AI Project
Write-Host "Initializing Git repository..." -ForegroundColor Cyan
git init

Write-Host "Adding all project files..." -ForegroundColor Cyan
git add .

Write-Host "Creating initial commit..." -ForegroundColor Cyan
git commit -m "Initial commit: Procure AI project"

Write-Host "Adding GitHub remote..." -ForegroundColor Cyan
git remote add origin https://github.com/singi-reddy-ranadheer/Procure-Ai.git

Write-Host "Pushing to main branch..." -ForegroundColor Cyan
git push -u origin main

Write-Host "SUCCESS: Procure AI project uploaded to GitHub!" -ForegroundColor Green
Write-Host "Repository URL: https://github.com/singi-reddy-ranadheer/Procure-Ai" -ForegroundColor Green