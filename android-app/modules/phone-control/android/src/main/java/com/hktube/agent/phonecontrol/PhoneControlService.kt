package com.hktube.agent.phonecontrol

import android.accessibilityservice.AccessibilityService
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.provider.Settings
import android.text.TextUtils
import android.os.Bundle
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD
import android.view.accessibility.AccessibilityNodeInfo.ACTION_SCROLL_FORWARD

class PhoneControlService : AccessibilityService() {
  @Volatile private var activePackage: String = ""

  override fun onServiceConnected() {
    super.onServiceConnected()
    current = this
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    val packageName = event?.packageName?.toString().orEmpty()
    if (packageName.isNotBlank()) {
      activePackage = packageName
    }
  }

  override fun onInterrupt() = Unit

  override fun onDestroy() {
    if (current === this) current = null
    super.onDestroy()
  }

  fun snapshot(): Map<String, Any> {
    val root = rootInActiveWindow ?: return mapOf("packageName" to activePackage, "labels" to emptyList<String>())
    return try {
      val labels = ArrayList<String>()
      collectLabels(root, labels, 0)
      val packageName = root.packageName?.toString()?.takeIf { it.isNotBlank() } ?: activePackage
      mapOf("packageName" to packageName, "labels" to labels.distinct().take(160))
    } finally { root.recycle() }
  }

  fun clickText(query: String): Map<String, Any> {
    val q = query.trim()
    if (q.isEmpty()) return result(false, "Tap text is empty")
    val root = rootInActiveWindow ?: return result(false, "No active screen is available")
    return try {
      val targets = linkedSetOf<String>()
      collectClickTargets(root, q, 0, targets)
      if (targets.isEmpty()) return result(false, "No clickable visible item matched '$q'")
      if (targets.size > 1) return result(false, "More than one visible item matched '$q'; use a more specific label")
      val clicked = clickMatching(root, q, 0)
      result(clicked, if (clicked) "Tapped the visible item '$q'" else "The matched item could not be clicked")
    } finally { root.recycle() }
  }

  fun typeText(value: String): Map<String, Any> {
    if (value.length > 2000) return result(false, "Text is limited to 2,000 characters")
    val root = rootInActiveWindow ?: return result(false, "No active screen is available")
    return try {
      val focused = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)
        ?: return result(false, "No focused text field is available")
      try {
        if (!focused.isEditable) return result(false, "The focused item is not an editable text field")
        if (focused.isPassword) return result(false, "Typing into password fields is disabled")
        val args = Bundle().apply { putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, value) }
        val changed = focused.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
        result(changed, if (changed) "Entered text in the focused field" else "The app did not accept text input")
      } finally { focused.recycle() }
    } finally { root.recycle() }
  }

  fun scroll(direction: String): Map<String, Any> {
    val root = rootInActiveWindow ?: return result(false, "No active screen is available")
    return try {
      val action = if (direction.equals("up", true)) ACTION_SCROLL_BACKWARD else ACTION_SCROLL_FORWARD
      val ok = scrollFirst(root, action, 0)
      result(ok, if (ok) "Scrolled ${direction.lowercase()}" else "No scrollable item is available")
    } finally { root.recycle() }
  }

  fun goBack(): Map<String, Any> {
    val ok = performGlobalAction(GLOBAL_ACTION_BACK)
    return result(ok, if (ok) "Went back" else "Android did not accept the Back action")
  }

  fun launchApp(query: String): Map<String, Any> {
    val needle = query.trim()
    if (needle.isEmpty()) return result(false, "App name is empty")
    val launchIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
    val matches = packageManager.queryIntentActivities(launchIntent, 0).filter { info ->
      val label = info.loadLabel(packageManager)?.toString().orEmpty()
      label.equals(needle, ignoreCase = true)
    }
    val packages = matches.map { it.activityInfo.packageName }.distinct()
    if (packages.isEmpty()) return result(false, "Could not find an installed app with the exact name '$needle'")
    if (packages.size > 1) return result(false, "More than one installed app has the exact name '$needle'")
    val match = matches.first()
    val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
      .setComponent(ComponentName(match.activityInfo.packageName, match.activityInfo.name))
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    startActivity(intent)
    return result(true, "Opened ${match.loadLabel(packageManager)}")
  }

  private fun collectLabels(node: AccessibilityNodeInfo, output: MutableList<String>, depth: Int) {
    if (depth > 24 || output.size >= 240 || !node.isVisibleToUser) return
    if (!node.isPassword) {
      val text = node.text?.toString()?.trim().orEmpty()
      val description = node.contentDescription?.toString()?.trim().orEmpty()
      if (text.isNotEmpty()) output.add(text.take(360))
      if (description.isNotEmpty() && !description.equals(text, ignoreCase = true)) output.add(description.take(360))
    }
    for (index in 0 until node.childCount) {
      val child = node.getChild(index) ?: continue
      try { collectLabels(child, output, depth + 1) } finally { child.recycle() }
      if (output.size >= 240) return
    }
  }

  private fun collectClickTargets(node: AccessibilityNodeInfo, query: String, depth: Int, targets: MutableSet<String>) {
    if (depth > 18 || targets.size > 1) return
    if (!node.isPassword) {
      val label = (node.text ?: node.contentDescription)?.toString()?.trim().orEmpty()
      if (label.equals(query, ignoreCase = true)) clickTargetKey(node)?.let { targets.add(it) }
    }
    for (index in 0 until node.childCount) {
      val child = node.getChild(index) ?: continue
      try { collectClickTargets(child, query, depth + 1, targets) } finally { child.recycle() }
      if (targets.size > 1) return
    }
  }

  private fun clickTargetKey(node: AccessibilityNodeInfo): String? {
    var cursor: AccessibilityNodeInfo? = AccessibilityNodeInfo.obtain(node)
    var depth = 0
    try {
      while (cursor != null && depth++ < 8) {
        val item = cursor ?: break
        if (item.isClickable) {
          val bounds = android.graphics.Rect()
          item.getBoundsInScreen(bounds)
          return "${bounds.left},${bounds.top},${bounds.right},${bounds.bottom}:${item.viewIdResourceName.orEmpty()}"
        }
        val parent = item.parent
        item.recycle()
        cursor = parent
      }
    } finally { cursor?.recycle() }
    return null
  }

  private fun clickMatching(node: AccessibilityNodeInfo, query: String, depth: Int): Boolean {
    if (depth > 18) return false
    if (!node.isPassword) {
      val label = (node.text ?: node.contentDescription)?.toString()?.trim().orEmpty()
      if (label.equals(query, ignoreCase = true) && performClickOnNodeOrParent(node)) return true
    }
    for (index in 0 until node.childCount) {
      val child = node.getChild(index) ?: continue
      val clicked = try { clickMatching(child, query, depth + 1) } finally { child.recycle() }
      if (clicked) return true
    }
    return false
  }

  private fun performClickOnNodeOrParent(node: AccessibilityNodeInfo): Boolean {
    var cursor: AccessibilityNodeInfo? = AccessibilityNodeInfo.obtain(node)
    var depth = 0
    try {
      while (cursor != null && depth++ < 8) {
        if (cursor.isClickable && cursor.performAction(AccessibilityNodeInfo.ACTION_CLICK)) return true
        val parent = cursor.parent
        cursor.recycle()
        cursor = parent
      }
    } finally { cursor?.recycle() }
    return false
  }

  private fun scrollFirst(node: AccessibilityNodeInfo, action: Int, depth: Int): Boolean {
    if (depth > 18) return false
    if (node.isScrollable && node.performAction(action)) return true
    for (index in 0 until node.childCount) {
      val child = node.getChild(index) ?: continue
      val didScroll = try { scrollFirst(child, action, depth + 1) } finally { child.recycle() }
      if (didScroll) return true
    }
    return false
  }

  private fun result(ok: Boolean, message: String) = mapOf("ok" to ok, "message" to message)

  companion object {
    @Volatile internal var current: PhoneControlService? = null

    fun isEnabled(context: Context): Boolean {
      val expected = ComponentName(context, PhoneControlService::class.java).flattenToString()
      val enabled = Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES).orEmpty()
      return TextUtils.SimpleStringSplitter(':').run {
        setString(enabled)
        var found = false
        while (hasNext()) if (next().equals(expected, ignoreCase = true)) found = true
        found
      }
    }
  }
}
