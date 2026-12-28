plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("com.google.devtools.ksp")
}

android {
    namespace = "com.nexora.music"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.nexora.music"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"

        // Configure your deployed shared NEXORA backend base URL (HTTPS in production).
        // Never embed third-party secret API keys (Jamendo / YouTube) inside the APK.
        buildConfigField(
            "String",
            "NEXORA_API_BASE_URL",
            "\"${project.findProperty("NEXORA_API_BASE_URL") ?: "http://10.0.2.2:3000"}\""
        )
    }

    // Core (Apache-2.0) vs Optional Full decoder flavor separation.
    // Warning: Enabling a GPL-3.0 FFmpeg decoder triggers GPL-3.0 distribution obligations.
    flavorDimensions += "decoder"
    productFlavors {
        create("core") {
            dimension = "decoder"
            // Uses Android platform codecs + Apache-2.0 AndroidX Media3 only.
        }
        create("full") {
            dimension = "decoder"
            // Reserved for organizations explicitly choosing GPL-3.0 distribution with FFmpeg.
        }
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    val media3Version = "1.5.0"
    val roomVersion = "2.6.1"

    // Jetpack Compose + Material 3 (Apache-2.0)
    implementation(platform("androidx.compose:compose-bom:2024.11.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")

    // Native background playback & lock-screen controls (Apache-2.0)
    implementation("androidx.media3:media3-exoplayer:$media3Version")
    implementation("androidx.media3:media3-session:$media3Version")
    implementation("androidx.media3:media3-ui:$media3Version")

    // Local Room persistence & DataStore preferences (Apache-2.0)
    implementation("androidx.room:room-runtime:$roomVersion")
    implementation("androidx.room:room-ktx:$roomVersion")
    ksp("androidx.room:room-compiler:$roomVersion")
    implementation("androidx.datastore:datastore-preferences:1.1.1")

    // Networking for shared NEXORA /api/* backend (Apache-2.0)
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")

    // Optional GPL-3.0 FFmpeg decoder intentionally NOT enabled by default:
    // "fullImplementation"("org.jellyfin.media3:media3-ffmpeg-decoder:1.5.0+1")

    // Firebase Auth + Cloud Firestore sync (Apache-2.0)
    implementation(platform("com.google.firebase:firebase-bom:33.7.0"))
    implementation("com.google.firebase:firebase-auth-ktx")
    implementation("com.google.firebase:firebase-firestore-ktx")
}
