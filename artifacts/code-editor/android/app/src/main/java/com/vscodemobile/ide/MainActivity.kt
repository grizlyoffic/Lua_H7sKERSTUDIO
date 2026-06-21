package com.vscodemobile.ide

import android.app.AlertDialog
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.widget.Toast
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import expo.modules.ReactActivityDelegateWrapper
import rikka.shizuku.Shizuku
import rikka.shizuku.ShizukuProvider

class MainActivity : ReactActivity() {

    companion object {
        private const val SHIZUKU_PERMISSION_REQUEST_CODE = 1001
        private const val SHIZUKU_PACKAGE = "moe.shizuku.privileged.api"
    }

    private var shizukuAuthorized = false

    private val shizukuRequestPermissionResultListener =
        Shizuku.OnRequestPermissionResultListener { requestCode, grantResult ->
            if (requestCode == SHIZUKU_PERMISSION_REQUEST_CODE) {
                if (grantResult == PackageManager.PERMISSION_GRANTED) {
                    shizukuAuthorized = true
                    Toast.makeText(this, "Shizuku permission granted!", Toast.LENGTH_SHORT).show()
                    continueAppLaunch()
                } else {
                    showShizukuDeniedDialog()
                }
            }
        }

    private val shizukuBinderReceivedListener = Shizuku.OnBinderReceivedListener {
        checkAndRequestShizukuPermission()
    }

    private val shizukuBinderDeadListener = Shizuku.OnBinderDeadListener {
        shizukuAuthorized = false
        runOnUiThread {
            Toast.makeText(this, "Shizuku stopped. Please restart Shizuku.", Toast.LENGTH_LONG).show()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        Shizuku.addRequestPermissionResultListener(shizukuRequestPermissionResultListener)
        Shizuku.addBinderReceivedListenerSticky(shizukuBinderReceivedListener)
        Shizuku.addBinderDeadListener(shizukuBinderDeadListener)

        if (!isShizukuInstalled()) {
            showShizukuNotInstalledDialog()
        } else if (Shizuku.pingBinder()) {
            checkAndRequestShizukuPermission()
        } else {
            showShizukuNotRunningDialog()
        }
    }

    private fun isShizukuInstalled(): Boolean {
        return try {
            packageManager.getPackageInfo(SHIZUKU_PACKAGE, 0)
            true
        } catch (e: PackageManager.NameNotFoundException) {
            false
        }
    }

    private fun checkAndRequestShizukuPermission() {
        when {
            Shizuku.isPreV11() -> {
                showShizukuOldVersionDialog()
            }
            Shizuku.checkSelfPermission() == PackageManager.PERMISSION_GRANTED -> {
                shizukuAuthorized = true
                continueAppLaunch()
            }
            Shizuku.shouldShowRequestPermissionRationale() -> {
                showShizukuRationaleDialog()
            }
            else -> {
                Shizuku.requestPermission(SHIZUKU_PERMISSION_REQUEST_CODE)
            }
        }
    }

    private fun continueAppLaunch() {
        runOnUiThread {
            Toast.makeText(this, "Shizuku ready. App is starting...", Toast.LENGTH_SHORT).show()
        }
    }

    private fun showShizukuNotInstalledDialog() {
        AlertDialog.Builder(this)
            .setTitle("Shizuku Required")
            .setMessage(
                "This app requires Shizuku to run. Shizuku provides elevated permissions " +
                "needed for code execution.\n\nPlease install Shizuku from the Play Store or GitHub."
            )
            .setPositiveButton("Install Shizuku") { _, _ ->
                try {
                    startActivity(
                        Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$SHIZUKU_PACKAGE"))
                    )
                } catch (e: Exception) {
                    startActivity(
                        Intent(Intent.ACTION_VIEW, Uri.parse("https://shizuku.rikka.app/"))
                    )
                }
            }
            .setNegativeButton("Exit") { _, _ ->
                finish()
            }
            .setCancelable(false)
            .show()
    }

    private fun showShizukuNotRunningDialog() {
        AlertDialog.Builder(this)
            .setTitle("Shizuku Not Running")
            .setMessage(
                "Shizuku is installed but not running.\n\n" +
                "Please open Shizuku app and start the service, then return to this app."
            )
            .setPositiveButton("Open Shizuku") { _, _ ->
                try {
                    val intent = packageManager.getLaunchIntentForPackage(SHIZUKU_PACKAGE)
                    if (intent != null) {
                        startActivity(intent)
                    } else {
                        startActivity(
                            Intent(Intent.ACTION_VIEW, Uri.parse("https://shizuku.rikka.app/"))
                        )
                    }
                } catch (e: Exception) {
                    Toast.makeText(this, "Could not open Shizuku", Toast.LENGTH_SHORT).show()
                }
            }
            .setNegativeButton("Exit") { _, _ ->
                finish()
            }
            .setCancelable(false)
            .show()
    }

    private fun showShizukuRationaleDialog() {
        AlertDialog.Builder(this)
            .setTitle("Shizuku Permission Required")
            .setMessage(
                "This app needs Shizuku permission to execute code with elevated privileges.\n\n" +
                "Please grant the permission when prompted."
            )
            .setPositiveButton("Grant Permission") { _, _ ->
                Shizuku.requestPermission(SHIZUKU_PERMISSION_REQUEST_CODE)
            }
            .setNegativeButton("Exit") { _, _ ->
                finish()
            }
            .setCancelable(false)
            .show()
    }

    private fun showShizukuDeniedDialog() {
        AlertDialog.Builder(this)
            .setTitle("Permission Denied")
            .setMessage(
                "Shizuku permission was denied. This app cannot function without it.\n\n" +
                "Please open Shizuku app, find this app in the list, and grant permission manually."
            )
            .setPositiveButton("Open Shizuku") { _, _ ->
                try {
                    val intent = packageManager.getLaunchIntentForPackage(SHIZUKU_PACKAGE)
                    if (intent != null) {
                        startActivity(intent)
                    }
                } catch (e: Exception) {
                    Toast.makeText(this, "Could not open Shizuku", Toast.LENGTH_SHORT).show()
                }
            }
            .setNeutralButton("Retry") { _, _ ->
                checkAndRequestShizukuPermission()
            }
            .setNegativeButton("Exit") { _, _ ->
                finish()
            }
            .setCancelable(false)
            .show()
    }

    private fun showShizukuOldVersionDialog() {
        AlertDialog.Builder(this)
            .setTitle("Shizuku Too Old")
            .setMessage(
                "Your Shizuku version is too old. Please update Shizuku to version 11 or higher."
            )
            .setPositiveButton("Update Shizuku") { _, _ ->
                try {
                    startActivity(
                        Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$SHIZUKU_PACKAGE"))
                    )
                } catch (e: Exception) {
                    startActivity(
                        Intent(Intent.ACTION_VIEW, Uri.parse("https://shizuku.rikka.app/"))
                    )
                }
            }
            .setNegativeButton("Exit") { _, _ ->
                finish()
            }
            .setCancelable(false)
            .show()
    }

    override fun onDestroy() {
        super.onDestroy()
        Shizuku.removeRequestPermissionResultListener(shizukuRequestPermissionResultListener)
        Shizuku.removeBinderReceivedListener(shizukuBinderReceivedListener)
        Shizuku.removeBinderDeadListener(shizukuBinderDeadListener)
    }

    override fun getMainComponentName(): String = "main"

    override fun createReactActivityDelegate(): ReactActivityDelegate {
        return ReactActivityDelegateWrapper(
            this,
            BuildConfig.IS_NEW_ARCHITECTURE_ENABLED,
            object : DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled) {}
        )
    }
}
