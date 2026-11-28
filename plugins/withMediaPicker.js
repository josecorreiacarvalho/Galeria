const {
  withAndroidManifest,
  withMainActivity,
} = require("@expo/config-plugins");

const fs = require("fs");
const path = require("path");

module.exports = function withMediaPicker(config) {
  config = withAndroidManifest(config, (config) => {
    const application =
      config.modResults.manifest.application[0];

    application.activity ??= [];

    const existe = application.activity.some(
      (activity) =>
        activity.$["android:name"] === ".MediaPickerActivity"
    );

    if (!existe) {
      application.activity.push({
        $: {
          "android:name": ".MediaPickerActivity",
          "android:exported": "true",
          "android:screenOrientation": "portrait",
        },
      });
    }

    return config;
  });

  config = withMainActivity(config, (config) => {
    config.modResults.contents =
      config.modResults.contents.replace(
        /^class MainActivity/m,
        "open class MainActivity"
      );

    const arquivo = path.join(
      path.dirname(config.modResults.path),
      "MediaPickerActivity.kt"
    );

    fs.writeFileSync(
      arquivo,
      `package ${config.android.package}

class MediaPickerActivity : MainActivity() {
    override fun invokeDefaultOnBackPressed() {
        finish()
    }
}
`,
      "utf8"
    );

    return config;
  });

  return config;
};