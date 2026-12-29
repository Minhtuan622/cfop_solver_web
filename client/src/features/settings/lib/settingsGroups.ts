export type SettingsGroupId = "solver" | "timer" | "study" | "appearance" | "privacy" | "account";

export type SettingsGroup = {
  id: SettingsGroupId;
  labelKey: string;
  descriptionKey: string;
};

export const SETTINGS_GROUPS: readonly SettingsGroup[] = [
  { id: "solver", labelKey: "settings.group.solver", descriptionKey: "settings.group.solverHelp" },
  { id: "timer", labelKey: "settings.group.timer", descriptionKey: "settings.group.timerHelp" },
  { id: "study", labelKey: "settings.group.study", descriptionKey: "settings.group.studyHelp" },
  { id: "appearance", labelKey: "settings.group.appearance", descriptionKey: "settings.group.appearanceHelp" },
  { id: "privacy", labelKey: "community.privacy.title", descriptionKey: "community.privacy.help" },
  { id: "account", labelKey: "settings.group.account", descriptionKey: "settings.group.accountHelp" },
];

const SIGNED_IN_ONLY: readonly SettingsGroupId[] = ["privacy", "account"];

export function isSignedInOnlyGroup(id: SettingsGroupId): boolean {
  return SIGNED_IN_ONLY.includes(id);
}

/** Nhóm "Riêng tư" và "Tài khoản" chỉ có nghĩa khi đã đăng nhập. */
export function visibleSettingsGroups(signedIn: boolean): readonly SettingsGroup[] {
  return signedIn ? SETTINGS_GROUPS : SETTINGS_GROUPS.filter(group => !SIGNED_IN_ONLY.includes(group.id));
}

export const DEFAULT_SETTINGS_GROUP: SettingsGroupId = "solver";
