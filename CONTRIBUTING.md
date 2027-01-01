# Contributing to RustNet / Contribuir a RustNet

Thank you for your interest in contributing to **RustNet Browser**! Every bug report, suggestion, documentation fix, and Pull Request helps make the project better.

---

## 🛠️ Development Setup / Configuración local

### Prerequisites
- [Node.js LTS](https://nodejs.org/) (`20+`)
- [Rust & Cargo](https://www.rust-lang.org/tools/install) (with Visual Studio Build Tools C++ on Windows) for `src-tauri/`, `src-tauri-installer/`, and `vpn-rust/`
- *(Optional)* Java 21 & Android SDK if building the Android APK locally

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
   npm install --legacy-peer-deps
   npm run dev                 # Web UI preview on http://localhost:3000
   npm run tauri:dev           # Full Tauri v2 (Rust + WebView2) desktop browser
   npm run installer:build-ui  # Build custom Windows installer frontend
   ```
4. **Verify checks** before committing:
   ```bash
   npm run lint
   npm run build
   node scripts/prepare-android-assets.mjs
   ```

---

## 📬 Submitting a Pull Request

- Keep PRs focused on a single feature or bug fix.
- If you edit shared shield assets, re-run `node scripts/prepare-android-assets.mjs` so Android and Tauri generated assets stay in sync.
- Keep `src-tauri/generated/content-shield.js` and `src-tauri/src/webview_tabs.rs` free of invasive prototype overrides on Google core domains so Search/Auth stay compatible.
- Use clear commit messages (e.g., `feat: add SPA password autofill prompt`, `fix: avoid Google BotGuard flags`).
- Explain **what** changed and **why** in your PR description.

## 🐛 Reporting Bugs or Requesting Features

- Check existing [Issues](https://github.com/AaronMalbranNunez/RustNet/issues) first to avoid duplicates.
- Use the provided **Bug Report** or **Feature Request** template when opening a new issue.
