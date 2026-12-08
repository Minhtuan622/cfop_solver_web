import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.minhtuan622.cfopsolver",
  appName: "CFOP Solver Studio",
  webDir: "dist/public",
  backgroundColor: "#e9e1d4",
  android: { allowMixedContent: false },
  plugins: {
    SplashScreen: { launchShowDuration: 0, backgroundColor: "#e9e1d4" },
  },
};

export default config;
