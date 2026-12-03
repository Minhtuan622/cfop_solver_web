import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.minhtuan622.cfopsolver",
  appName: "CFOP Solver Studio",
  webDir: "dist/public",
  backgroundColor: "#f8f7f3",
  android: { allowMixedContent: false },
  plugins: {
    SplashScreen: { launchShowDuration: 0, backgroundColor: "#f8f7f3" },
  },
};

export default config;
