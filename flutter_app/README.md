# Warung Che Siti — Flutter App

Copy `pubspec.yaml` and the `lib/` folder into your Flutter project created in VS Code or Android Studio (`flutter create warung_che_siti`).

## Install Dependencies

```bash
flutter pub get
```

## Run Against Your Live Backend

Never hardcode the backend URL. Pass it via `--dart-define`:

- **Android Emulator** (connecting to backend running on your machine port 3000):
  ```bash
  flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000
  ```
- **iOS Simulator / Desktop**:
  ```bash
  flutter run --dart-define=API_BASE_URL=http://localhost:3000
  ```
- **Hosted / Containerized Backend**:
  ```bash
  flutter run --dart-define=API_BASE_URL=https://your-backend-url.example.com
  ```

## Build Debug APK (for CI/CD Stage 3)

```bash
flutter build apk --debug --dart-define=API_BASE_URL=https://your-backend-url.example.com
```
