const { withAndroidManifest, withDangerousMod, withMainApplication } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

const PACKAGE = "com.mrhkw.hktubeagent.accessibility";

module.exports = function withAccessibilityController(config) {
  config = withAndroidManifest(config, config => {
    const manifest = config.modResults.manifest;
    const application = manifest.application?.[0];
    if (!application) throw new Error("Android application manifest is missing.");
    application.service = application.service ?? [];
    const exists = application.service.some(item => item.$?.["android:name"] === ".accessibility.SalmanAccessibilityService");
    if (!exists) application.service.push({
      $: {
        "android:name": ".accessibility.SalmanAccessibilityService",
        "android:label": "Salman Assistant Screen Control",
        "android:permission": "android.permission.BIND_ACCESSIBILITY_SERVICE",
        "android:exported": "true"
      },
      "intent-filter": [{ action: [{ $: { "android:name": "android.accessibilityservice.AccessibilityService" } }] }],
      "meta-data": [{ $: { "android:name": "android.accessibilityservice", "android:resource": "@xml/salman_accessibility_service" } }]
    });
    return config;
  });

  config = withDangerousMod(config, ["android", async config => {
    const root = config.modRequest.platformProjectRoot;
    const xmlDir = path.join(root, "app/src/main/res/xml");
    const javaDir = path.join(root, "app/src/main/java/com/mrhkw/hktubeagent/accessibility");
    fs.mkdirSync(xmlDir, { recursive: true });
    fs.mkdirSync(javaDir, { recursive: true });
    fs.writeFileSync(path.join(xmlDir, "salman_accessibility_service.xml"), `<?xml version="1.0" encoding="utf-8"?>
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:accessibilityEventTypes="typeWindowStateChanged|typeWindowContentChanged|typeViewScrolled"
    android:accessibilityFeedbackType="feedbackGeneric"
    android:notificationTimeout="150"
    android:canRetrieveWindowContent="true"
    android:canPerformGestures="true"
    android:accessibilityFlags="flagReportViewIds|flagRetrieveInteractiveWindows"
    android:description="@string/app_name" />`);
    fs.writeFileSync(path.join(javaDir, "SalmanAccessibilityService.kt"), SERVICE_KOTLIN);
    fs.writeFileSync(path.join(javaDir, "AccessibilityControllerModule.kt"), MODULE_KOTLIN);
    fs.writeFileSync(path.join(javaDir, "AccessibilityControllerPackage.kt"), PACKAGE_KOTLIN);
    return config;
  }]);

  config = withMainApplication(config, config => {
    const contents = config.modResults.contents;
    if (contents.includes("AccessibilityControllerPackage()")) return config;
    const marker = "PackageList(this).packages.apply {";
    if (!contents.includes(marker)) throw new Error("Could not locate Expo PackageList registration in MainApplication.");
    const packageImport = "import com.mrhkw.hktubeagent.accessibility.AccessibilityControllerPackage";
    const withImport = contents.includes(packageImport) ? contents : contents.replace(/^(package [^\n]+\n)/, "$1\n" + packageImport + "\n");
    config.modResults.contents = withImport.replace(marker, marker + "\n              add(AccessibilityControllerPackage())");
    return config;
  });
  return config;
};

const SERVICE_KOTLIN = `package ${PACKAGE}

import android.accessibilityservice.AccessibilityService
import android.graphics.Path
import android.view.accessibility.AccessibilityEvent

class SalmanAccessibilityService : AccessibilityService() {
    override fun onServiceConnected() { instance = this }
    override fun onAccessibilityEvent(event: AccessibilityEvent?) { }
    override fun onInterrupt() { }
    override fun onDestroy() { if (instance === this) instance = null; super.onDestroy() }

    fun screenText(): String {
        val root = rootInActiveWindow ?: return ""
        val output = StringBuilder()
        fun visit(node: android.view.accessibility.AccessibilityNodeInfo?, depth: Int) {
            if (node == null || depth > 18 || output.length > 12000) return
            val text = node.text?.toString()?.trim().orEmpty()
            val description = node.contentDescription?.toString()?.trim().orEmpty()
            if (text.isNotEmpty()) output.append(text).append('\\n')
            else if (description.isNotEmpty()) output.append(description).append('\\n')
            for (index in 0 until node.childCount) {
                val child = node.getChild(index) ?: continue
                try { visit(child, depth + 1) } finally { child.recycle() }
            }
        }
        visit(root, 0)
        root.recycle()
        return output.toString().take(12000)
    }

    fun interactiveNodes(): String {
        val root = rootInActiveWindow ?: return "[]"
        val nodes = org.json.JSONArray()
        fun visit(node: android.view.accessibility.AccessibilityNodeInfo?, depth: Int) {
            if (node == null || depth > 18 || nodes.length() >= 300) return
            val text = node.text?.toString()?.trim().orEmpty()
            val desc = node.contentDescription?.toString()?.trim().orEmpty()
            val rect = android.graphics.Rect()
            node.getBoundsInScreen(rect)
            if (node.isVisibleToUser && (text.isNotEmpty() || desc.isNotEmpty() || node.isClickable || node.isEditable || node.isScrollable)) {
                nodes.put(org.json.JSONObject().apply {
                    put("text", text); put("description", desc)
                    put("viewId", node.viewIdResourceName ?: "")
                    put("className", node.className?.toString() ?: "")
                    put("clickable", node.isClickable); put("editable", node.isEditable)
                    put("scrollable", node.isScrollable); put("enabled", node.isEnabled)
                    put("bounds", org.json.JSONObject().put("left",rect.left).put("top",rect.top).put("right",rect.right).put("bottom",rect.bottom))
                })
            }
            for (i in 0 until node.childCount) {
                val child = node.getChild(i) ?: continue
                try { visit(child, depth + 1) } finally { child.recycle() }
            }
        }
        visit(root, 0)
        root.recycle()
        return nodes.toString()
    }

    fun performSemanticAction(selector: String, action: String, value: String?): Boolean {
        val root = rootInActiveWindow ?: return false
        fun find(node: android.view.accessibility.AccessibilityNodeInfo?, depth: Int): android.view.accessibility.AccessibilityNodeInfo? {
            if (node == null || depth > 18) return null
            val matches = node.viewIdResourceName == selector ||
                node.text?.toString()?.equals(selector, true) == true ||
                node.contentDescription?.toString()?.equals(selector, true) == true
            if (matches && node.isVisibleToUser && node.isEnabled) return android.view.accessibility.AccessibilityNodeInfo.obtain(node)
            for (i in 0 until node.childCount) {
                val child = node.getChild(i) ?: continue
                try {
                    val found = find(child, depth + 1)
                    if (found != null) return found
                } finally { child.recycle() }
            }
            return null
        }
        val node = find(root, 0)
        root.recycle()
        if (node == null) return false
        val ok = when (action) {
            "click" -> node.isClickable && node.performAction(android.view.accessibility.AccessibilityNodeInfo.ACTION_CLICK)
            "focus" -> node.performAction(android.view.accessibility.AccessibilityNodeInfo.ACTION_FOCUS)
            "set_text" -> if (!node.isEditable || value.isNullOrBlank() || value.length > 4000) false else node.performAction(
                android.view.accessibility.AccessibilityNodeInfo.ACTION_SET_TEXT,
                android.os.Bundle().apply { putCharSequence(android.view.accessibility.AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, value) })
            "scroll_forward" -> node.isScrollable && node.performAction(android.view.accessibility.AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)
            "scroll_backward" -> node.isScrollable && node.performAction(android.view.accessibility.AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD)
            else -> false
        }
        node.recycle()
        return ok
    }

    fun globalAction(action: String): Boolean = when (action) {
        "back" -> performGlobalAction(GLOBAL_ACTION_BACK)
        "home" -> performGlobalAction(GLOBAL_ACTION_HOME)
        "recents" -> performGlobalAction(GLOBAL_ACTION_RECENTS)
        "notifications" -> performGlobalAction(GLOBAL_ACTION_NOTIFICATIONS)
        "quick_settings" -> performGlobalAction(GLOBAL_ACTION_QUICK_SETTINGS)
        else -> false
    }

    fun tap(x: Float, y: Float, done: (Boolean) -> Unit) {
        val path = Path().apply { moveTo(x, y) }
        val gesture = android.accessibilityservice.GestureDescription.Builder()
            .addStroke(android.accessibilityservice.GestureDescription.StrokeDescription(path, 0, 80))
            .build()
        done(dispatchGesture(gesture, null, null))
    }

    companion object { @Volatile var instance: SalmanAccessibilityService? = null }
}
`;

const MODULE_KOTLIN = `package ${PACKAGE}

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.ColorSpace
import android.hardware.HardwareBuffer
import android.os.Build
import android.provider.Settings
import android.util.Base64
import android.view.Display
import com.facebook.react.bridge.*
import java.io.ByteArrayOutputStream

class AccessibilityControllerModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "SalmanAccessibilityController"

    @ReactMethod fun isEnabled(promise: Promise) { promise.resolve(SalmanAccessibilityService.instance != null) }

    @ReactMethod fun openSettings(promise: Promise) {
        try {
            val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            promise.resolve(true)
        } catch (error: Exception) { promise.reject("ACCESSIBILITY_SETTINGS_FAILED", error) }
    }

    @ReactMethod fun getScreenText(promise: Promise) {
        val service = SalmanAccessibilityService.instance
        if (service == null) { promise.reject("ACCESSIBILITY_DISABLED", "Enable Salman Assistant Screen Control in Android Accessibility settings."); return }
        try { promise.resolve(service.screenText()) } catch (error: Exception) { promise.reject("SCREEN_READ_FAILED", error) }
    }

    @ReactMethod fun getInteractiveNodes(promise: Promise) {
        val service = SalmanAccessibilityService.instance
        if (service == null) { promise.reject("ACCESSIBILITY_DISABLED", "Enable the accessibility service in Android settings."); return }
        try { promise.resolve(service.interactiveNodes()) } catch (error: Exception) { promise.reject("NODE_SCAN_FAILED", error) }
    }

    @ReactMethod fun performSemanticAction(selector: String, action: String, value: String?, promise: Promise) {
        val service = SalmanAccessibilityService.instance
        if (service == null) { promise.reject("ACCESSIBILITY_DISABLED", "Accessibility permission is not enabled."); return }
        if (selector.isBlank() || selector.length > 300) { promise.reject("INVALID_SELECTOR", "Provide visible text, description or resource ID."); return }
        if (action !in setOf("click", "focus", "set_text", "scroll_forward", "scroll_backward")) { promise.reject("INVALID_ACTION", "Unsupported semantic action."); return }
        try {
            if (service.performSemanticAction(selector, action, value)) promise.resolve(true)
            else promise.reject("SEMANTIC_ACTION_FAILED", "No matching visible node accepted the action. Refresh the node tree and verify the target.")
        } catch (error: Exception) { promise.reject("SEMANTIC_ACTION_FAILED", error) }
    }

    @ReactMethod fun performGlobalAction(action: String, promise: Promise) {
        val service = SalmanAccessibilityService.instance
        if (service == null) { promise.reject("ACCESSIBILITY_DISABLED", "Accessibility permission is not enabled."); return }
        if (action !in setOf("back", "home", "recents", "notifications", "quick_settings")) {
            promise.reject("INVALID_GLOBAL_ACTION", "Unsupported Android system action."); return
        }
        try {
            if (service.globalAction(action)) promise.resolve(true)
            else promise.reject("GLOBAL_ACTION_REJECTED", "Android rejected the system action.")
        } catch (error: Exception) { promise.reject("GLOBAL_ACTION_FAILED", error) }
    }

    @ReactMethod fun launchApp(packageName: String, promise: Promise) {
        val service = SalmanAccessibilityService.instance
        if (service == null) { promise.reject("ACCESSIBILITY_DISABLED", "Enable Salman Accessibility before launching apps from the phone control panel."); return }
        val allowed = setOf(
            "com.google.android.youtube", "com.android.chrome", "com.whatsapp",
            "com.google.android.gm", "com.google.android.apps.docs",
            "com.google.android.apps.maps", "com.google.android.calendar",
            "com.spotify.music", "com.zhiliaoapp.musically", "org.telegram.messenger",
            "com.discord", "com.instagram.android"
        )
        if (packageName !in allowed) { promise.reject("APP_NOT_ALLOWED", "This app is not in the approved launcher list."); return }
        try {
            val launchIntent = context.packageManager.getLaunchIntentForPackage(packageName)
                ?: throw IllegalStateException("This app is not installed or Android did not expose a launch activity.")
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(launchIntent)
            promise.resolve(true)
        } catch (error: Exception) { promise.reject("APP_LAUNCH_FAILED", error) }
    }

    @ReactMethod fun tap(x: Double, y: Double, promise: Promise) {
        val service = SalmanAccessibilityService.instance
        if (service == null) { promise.reject("ACCESSIBILITY_DISABLED", "Accessibility permission is not enabled."); return }
        service.tap(x.toFloat(), y.toFloat()) { accepted -> if (accepted) promise.resolve(true) else promise.reject("GESTURE_REJECTED", "Android rejected the requested tap.") }
    }

    @ReactMethod fun setFocusedText(value: String, promise: Promise) {
        val service = SalmanAccessibilityService.instance
        if (service == null) { promise.reject("ACCESSIBILITY_DISABLED", "Accessibility permission is not enabled."); return }
        val node = service.rootInActiveWindow?.findFocus(android.view.accessibility.AccessibilityNodeInfo.FOCUS_INPUT)
        if (node == null) { promise.reject("NO_FOCUSED_FIELD", "No focused text field is available."); return }
        val args = android.os.Bundle().apply { putCharSequence(android.view.accessibility.AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, value.take(4000)) }
        val ok = node.performAction(android.view.accessibility.AccessibilityNodeInfo.ACTION_SET_TEXT, args)
        node.recycle()
        if (ok) promise.resolve(true) else promise.reject("TEXT_ENTRY_REJECTED", "The focused field does not allow text entry.")
    }

    @ReactMethod fun captureScreen(promise: Promise) {
        if (Build.VERSION.SDK_INT < 30) { promise.reject("SCREEN_CAPTURE_UNSUPPORTED", "Live screen snapshots require Android 11 or newer."); return }
        val service = SalmanAccessibilityService.instance
        if (service == null) { promise.reject("ACCESSIBILITY_DISABLED", "Enable the accessibility service before screen capture."); return }
        service.takeScreenshot(Display.DEFAULT_DISPLAY, context.mainExecutor, object : AccessibilityService.TakeScreenshotCallback {
            override fun onSuccess(result: AccessibilityService.ScreenshotResult) {
                val buffer: HardwareBuffer = result.hardwareBuffer
                try {
                    val bitmap = Bitmap.wrapHardwareBuffer(buffer, result.colorSpace ?: ColorSpace.get(ColorSpace.Named.SRGB))
                    if (bitmap == null) { promise.reject("SCREENSHOT_EMPTY", "Android returned an empty screen snapshot."); return }
                    val bytes = ByteArrayOutputStream()
                    bitmap.compress(Bitmap.CompressFormat.JPEG, 65, bytes)
                    bitmap.recycle()
                    promise.resolve(Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP))
                } catch (error: Exception) { promise.reject("SCREENSHOT_FAILED", error) }
                finally { buffer.close() }
            }
            override fun onFailure(errorCode: Int) { promise.reject("SCREENSHOT_FAILED", "Android screen capture failed with code $errorCode.") }
        })
    }
}
`;

const PACKAGE_KOTLIN = `package ${PACKAGE}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class AccessibilityControllerPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
        listOf(AccessibilityControllerModule(context))
    override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
`;
