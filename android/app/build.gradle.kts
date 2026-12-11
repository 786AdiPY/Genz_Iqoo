plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "app.equalchat"
    compileSdk = 36

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        applicationId = "app.equalchat"
        minSdk = 26          // MediaPipe Tasks needs 24+, ONNX Runtime 24+
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
        // MediaPipe Tasks ships no x86 libraries, so real arm64 phones (and arm64 emulators) only.
        ndk { abiFilters += listOf("arm64-v8a") }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            // Signed with the debug key for now so `assembleRelease` installs. Add a real keystore
            // (key.properties, git-ignored) before publishing.
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    buildFeatures { compose = true }

    // The ONNX model is large and already compressed; don't let aapt try to compress it again.
    androidResources { noCompress += listOf("onnx", "task") }

    packaging { jniLibs.pickFirsts += "**/libc++_shared.so" }

    // Single source of truth for the AI files: the web app's public/models. They are copied into the
    // APK's assets at build time instead of being committed twice.
    sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("generated/assets").get().asFile)
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

val copyModels = tasks.register<Copy>("copyModels") {
    from(rootProject.file("../public/models")) {
        include("isl_signs.onnx", "isl_labels.json", "isl_vocab.json", "hand_landmarker.task", "pose_landmarker_lite.task")
    }
    into(layout.buildDirectory.dir("generated/assets/models"))
}
tasks.matching { it.name.matches(Regex("merge.*Assets")) || it.name.matches(Regex("lintVitalAnalyze.*")) || it.name.matches(Regex("generate.*LintVitalReportModel")) }
    .configureEach { dependsOn(copyModels) }

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2025.10.01")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-core")
    implementation("androidx.activity:activity-compose:1.11.0")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.9.4")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.9.4")
    debugImplementation("androidx.compose.ui:ui-tooling")
    testImplementation("junit:junit:4.13.2")

    // CameraX: live camera frames
    val camerax = "1.4.2"
    implementation("androidx.camera:camera-core:$camerax")
    implementation("androidx.camera:camera-camera2:$camerax")
    implementation("androidx.camera:camera-lifecycle:$camerax")
    implementation("androidx.camera:camera-view:$camerax")

    // ONNX Runtime Mobile: runs isl_signs.onnx
    implementation("com.microsoft.onnxruntime:onnxruntime-android:1.22.0")

    // MediaPipe hand + pose landmarks (the same trackers the web app uses)
    implementation("com.google.mediapipe:tasks-vision:0.10.21")
}
