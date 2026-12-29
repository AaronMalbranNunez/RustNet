# Contributing to RustNet / Contribuir a RustNet

Thank you for your interest in contributing to **RustNet Browser**! Every bug report, suggestion, documentation fix, and Pull Request helps make the project better.

---

## 🛠️ Development Setup / Configuración local

### Prerequisites
- [Rust](https://www.rust-lang.org/tools/install) (`stable`)
- [Node.js LTS](https://nodejs.org/) (`20+`)
- [Tauri v2 system dependencies](https://v2.tauri.app/start/prerequisites/)

### Steps
1. **Fork** the repository and clone your fork:
   ```bash
   git clone https://github.com/<your-username>/RustNet.git
   cd RustNet
   ```
2. **Create a branch** for your change:
   ```bash
   git checkout -b feat/my-improvement
   ```
3. **Install dependencies** and run the app locally:
   ```bash
   npm install
   npm run tauri dev
   ```
4. **Verify checks** before committing:
   ```bash
   npm run lint
   npm run build
   cd src-tauri && cargo check
   ```

---

## 📬 Submitting a Pull Request

- Keep PRs focused on a single feature or bug fix.
- Use clear commit messages (e.g., `feat: add keyboard shortcut for private tab`, `fix: prevent popup overlay crash`).
- Explain **what** changed and **why** in your PR description.

## 🐛 Reporting Bugs or Requesting Features

- Check existing [Issues](https://github.com/AaronMalbranNunez/RustNet/issues) first to avoid duplicates.
- Use the provided **Bug Report** or **Feature Request** template when opening a new issue.
