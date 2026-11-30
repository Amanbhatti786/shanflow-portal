package com.shanora.shanflow

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.widget.Button
import android.widget.EditText
import android.widget.RadioGroup
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import kotlin.concurrent.thread

class MainActivity : AppCompatActivity() {

    private lateinit var etLicenseKey: EditText
    private lateinit var btnVerifyLicense: Button
    private lateinit var tvLicenseStatus: TextView
    private lateinit var rgMode: RadioGroup
    private lateinit var rgTargetApp: RadioGroup
    private lateinit var rgSpeed: RadioGroup
    private lateinit var etDailyLimit: EditText
    private lateinit var tvStats: TextView
    private lateinit var btnAccessibility: Button
    private lateinit var btnToggleAutomation: Button
    private lateinit var btnWhatsApp: Button

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        etLicenseKey = findViewById(R.id.etLicenseKey)
        btnVerifyLicense = findViewById(R.id.btnVerifyLicense)
        tvLicenseStatus = findViewById(R.id.tvLicenseStatus)
        rgMode = findViewById(R.id.rgMode)
        rgTargetApp = findViewById(R.id.rgTargetApp)
        rgSpeed = findViewById(R.id.rgSpeed)
        etDailyLimit = findViewById(R.id.etDailyLimit)
        tvStats = findViewById(R.id.tvStats)
        btnAccessibility = findViewById(R.id.btnAccessibility)
        btnToggleAutomation = findViewById(R.id.btnToggleAutomation)
        btnWhatsApp = findViewById(R.id.btnWhatsApp)

        loadSavedSettings()

        btnVerifyLicense.setOnClickListener {
            val keyInput = etLicenseKey.text.toString().trim()
            if (keyInput.isEmpty()) {
                Toast.makeText(this, "Enter license key first", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            btnVerifyLicense.isEnabled = false
            tvLicenseStatus.text = "Status: Verifying..."

            thread {
                val res = LicenseManager.verifyLicense(this, keyInput)
                runOnUiThread {
                    btnVerifyLicense.isEnabled = true
                    if (res.valid) {
                        val expText = res.expiresAt?.let { " (Expires: $it)" } ?: ""
                        tvLicenseStatus.text = "Status: Active$expText"
                        tvLicenseStatus.setTextColor(0xFF10B981.toInt())
                    } else {
                        tvLicenseStatus.text = "Status: ${res.message}"
                        tvLicenseStatus.setTextColor(0xFFEF4444.toInt())
                    }
                }
            }
        }

        rgMode.setOnCheckedChangeListener { _, checkedId ->
            val mode = if (checkedId == R.id.rbUnfollow) AutomationMode.UNFOLLOW else AutomationMode.FOLLOW
            AutomationConfig.setMode(this, mode)
        }

        rgTargetApp.setOnCheckedChangeListener { _, checkedId ->
            val app = if (checkedId == R.id.rbTikTokLite) TargetApp.TIKTOK_LITE else TargetApp.TIKTOK
            AutomationConfig.setTargetApp(this, app)
        }

        rgSpeed.setOnCheckedChangeListener { _, checkedId ->
            val speed = when (checkedId) {
                R.id.rbNormal -> SpeedPreset.NORMAL
                R.id.rbFast -> SpeedPreset.FAST
                else -> SpeedPreset.SAFE
            }
            AutomationConfig.setSpeed(this, speed)
        }

        btnAccessibility.setOnClickListener {
            startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
        }

        btnToggleAutomation.setOnClickListener {
            if (!LicenseManager.isLocallyActivated(this)) {
                Toast.makeText(this, "Activate a valid license key first", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }

            val limitVal = etDailyLimit.text.toString().toIntOrNull() ?: AutomationConfig.getDailyLimit(this)
            AutomationConfig.setDailyLimit(this, limitVal)

            val nextRunning = !AutomationConfig.isRunning(this)
            AutomationConfig.setRunning(this, nextRunning)
            updateToggleButton()
        }

        btnWhatsApp.setOnClickListener {
            val url = "https://wa.me/923033639664?text=Hello%20ShanFlow%20Support"
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        }
    }

    override fun onResume() {
        super.onResume()
        tvStats.text = "Today Completed: ${AutomationConfig.getDoneToday(this)} / ${AutomationConfig.getDailyLimit(this)}"
        updateToggleButton()
    }

    private fun loadSavedSettings() {
        etLicenseKey.setText(LicenseManager.getSavedKey(this))
        if (LicenseManager.isLocallyActivated(this)) {
            tvLicenseStatus.text = "Status: Active"
            tvLicenseStatus.setTextColor(0xFF10B981.toInt())
        }

        when (AutomationConfig.getMode(this)) {
            AutomationMode.FOLLOW -> rgMode.check(R.id.rbFollow)
            AutomationMode.UNFOLLOW -> rgMode.check(R.id.rbUnfollow)
        }

        when (AutomationConfig.getTargetApp(this)) {
            TargetApp.TIKTOK -> rgTargetApp.check(R.id.rbTikTok)
            TargetApp.TIKTOK_LITE -> rgTargetApp.check(R.id.rbTikTokLite)
        }

        when (AutomationConfig.getSpeed(this)) {
            SpeedPreset.SAFE -> rgSpeed.check(R.id.rbSafe)
            SpeedPreset.NORMAL -> rgSpeed.check(R.id.rbNormal)
            SpeedPreset.FAST -> rgSpeed.check(R.id.rbFast)
        }

        etDailyLimit.setText(AutomationConfig.getDailyLimit(this).toString())
        tvStats.text = "Today Completed: ${AutomationConfig.getDoneToday(this)} / ${AutomationConfig.getDailyLimit(this)}"
        updateToggleButton()
    }

    private fun updateToggleButton() {
        val running = AutomationConfig.isRunning(this)
        btnToggleAutomation.text = if (running) "Stop Automation" else "Start Automation"
    }
}
