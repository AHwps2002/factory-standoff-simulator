# Factory Standoff Simulator — Android

Android 版是一个原生 WebView 外壳，直接打包 `prototype/` 下的网页资源，支持离线启动、联机 P2P、公共房间列表、语音、地图导入导出和触摸拖动棋盘。

## 特性

- 使用 `WebViewAssetLoader` 从 `https://appassets.androidplatform.net/assets/` 加载本地网页，避免 `file://` 限制和相对路径 `fetch` 失败。
- 启用 JavaScript、DOM Storage、数据库、WebRTC 媒体播放和麦克风权限。
- 支持 `<input type="file">` 文件选择，用于导入地图和复盘 JSON。
- 通过 `FactoryStandoffAndroid.saveText(filename, text)` 把战报和地图导出到应用专属下载目录。
- 支持 Android 返回键、横竖屏切换不重建 Activity、全屏 WebView 和触摸拖动地图。
- 使用现有 `desktop/assets/icon.png` 生成启动图标。

## 本地构建

需要 JDK 17、Gradle 8.7 和 Android SDK Platform 34：

```powershell
gradle -p android assembleDebug
```

APK 输出：

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

`android/app/build.gradle` 会把仓库根目录的 `prototype/` 直接作为 Web 资源目录，因此无需另外复制网页文件。

## GitHub Actions

仓库提供手动触发的 `.github/workflows/android-apk.yml`：

- 安装 Java 17、Android SDK 和 Gradle 8.7。
- 执行 `gradle -p android assembleDebug`。
- 上传 `app-debug.apk` 构建产物。

## 说明

当前生成的是调试签名 APK，适合安装测试和原型分发；正式发布前应换成自己的 release keystore，并调整版本号和签名配置。
