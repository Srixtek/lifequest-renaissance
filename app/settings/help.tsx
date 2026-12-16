import { ScrollView } from 'react-native';
import { Body } from '@/src/design-system/ui';
import { SettingsSubScreen } from '@/src/design-system/LifestyleSettingsHub';
import { HELP_LINES, HEALTH_GUARDRAIL } from '@/src/data/content/helpLines';
import { spacing } from '@/src/design-system/theme';

export default function SettingsHelpScreen() {
  return (
    <ScrollView contentContainerStyle={{ padding: spacing.md }}>
      <SettingsSubScreen>
        <Body muted>LifeQuest Lifestyle — données locales, hors ligne.</Body>
        {HELP_LINES.map((h) => (
          <Body key={h.id}>
            {h.name} — {h.phone} ({h.hours})
          </Body>
        ))}
        <Body muted>{HEALTH_GUARDRAIL}</Body>
      </SettingsSubScreen>
    </ScrollView>
  );
}