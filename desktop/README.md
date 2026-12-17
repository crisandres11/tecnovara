# TECNOVARA Desktop

Aplicación de escritorio para Windows basada en Tauri 2 y en los archivos web del repositorio principal.

## Enfoque

- El contenido de la interfaz se empaqueta como archivos locales.
- La web publicada y su configuración de Vercel no se reemplazan.
- Los instaladores previstos son NSIS (.exe) y MSI (.msi).
- La carpeta `desktop-dist/` se genera durante la compilación y no se versiona.

## Compilación local

Requisitos: Windows, Rust (MSVC), Microsoft C++ Build Tools, WebView2 Runtime y Python 3.

Desde la raíz del repositorio:

```powershell
cargo install tauri-cli --version "^2" --locked
cargo tauri build --manifest-path src-tauri/Cargo.toml
```

Los instaladores se generan bajo `src-tauri/target/release/bundle/`.

## Importante: servicios en línea

Esta primera base empaqueta el contenido estático. Antes de considerar la aplicación lista para distribuir, hay que adaptar y probar las llamadas a las API de Vercel y los servicios de Firebase: las rutas relativas `/api/...` no se ejecutan dentro de una copia estática local por sí solas. También se debe revisar el comportamiento sin conexión y la navegación entre cursos.
