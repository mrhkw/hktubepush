package com.hktube.agent.phonecontrol

import android.content.Intent
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PhoneControlModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("HkTubePhoneControl")

    AsyncFunction("isAccessibilityEnabled") {
      val context = appContext.reactContext?.applicationContext
        ?: throw IllegalStateException("Android application context is unavailable")
      PhoneControlService.isEnabled(context)
    }

    AsyncFunction("openAccessibilitySettings") {
      val context = appContext.reactContext?.applicationContext
        ?: throw IllegalStateException("Android application context is unavailable")
      val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
      true
    }

    AsyncFunction("getScreenSnapshot") {
      PhoneControlService.current?.snapshot()
        ?: mapOf("packageName" to "", "labels" to emptyList<String>())
    }

    AsyncFunction("clickText") { text: String ->
      PhoneControlService.current?.clickText(text)
        ?: mapOf("ok" to false, "message" to "Enable HkTube Agent in Android Accessibility settings first")
    }

    AsyncFunction("typeText") { text: String ->
      PhoneControlService.current?.typeText(text)
        ?: mapOf("ok" to false, "message" to "Enable HkTube Agent in Android Accessibility settings first")
    }

    AsyncFunction("scroll") { direction: String ->
      PhoneControlService.current?.scroll(direction)
        ?: mapOf("ok" to false, "message" to "Enable HkTube Agent in Android Accessibility settings first")
    }

    AsyncFunction("goBack") {
      PhoneControlService.current?.goBack()
        ?: mapOf("ok" to false, "message" to "Enable HkTube Agent in Android Accessibility settings first")
    }

    AsyncFunction("launchApp") { appName: String ->
      PhoneControlService.current?.launchApp(appName)
        ?: mapOf("ok" to false, "message" to "Enable HkTube Agent in Android Accessibility settings first")
    }

  }
}
