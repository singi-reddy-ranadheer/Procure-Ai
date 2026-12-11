# Git Setup Script for ProcureAI
Write-Host "Initializing Git repository..."
git init

Write-Host "Adding all project files..."
git add .

Write-Host "Creating initial commit..."
git commit -m "Initial commit: Procure AI project"

Write-Host "Adding remote origin..."
git remote add origin https://github.com/singi-reddy-ranadheer/Procure-Ai.git

Write-Host "Pushing to main branch..."
git push -u origin main

Write-Host "Git setup complete!"
Write-Host "Please verify the repository at https://github.com/singi-reddy-ranadheer/Procure-Ai"