const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('Starting AquaSentry AI unified build...');
execSync('npm install', { cwd: path.join(__dirname, 'frontend'), stdio: 'inherit' });
execSync('npm run build', { cwd: path.join(__dirname, 'frontend'), stdio: 'inherit' });

const src = path.join(__dirname, 'frontend', 'dist');
const dest = path.join(__dirname, 'dist');

if (fs.existsSync(src)) {
  fs.cpSync(src, dest, { recursive: true, force: true });
  console.log('Successfully mirrored frontend/dist to root dist/');
}
console.log('Build finished successfully.');
