import type { ComponentProps } from 'react';
import type { TextStyle } from 'react-native';
import { Field } from '../ui';

type FieldProps = ComponentProps<typeof Field>;
import { spacing } from '../theme';
import { LIFESTYLE_PRODUCT } from '../../config/lifestyleProduct';
import { useMasterpieceThemedStyles } from './semanticTokens';

/** Champ texte Lifestyle — surface inset + bordures sémantiques (brief M1.4). */
export function MasterpieceField(props: FieldProps) {
  const mpStyles = useMasterpieceThemedStyles((_colors, semantic) => ({
    input: {
      borderWidth: 1,
      borderColor: semantic.border.subtle,
      backgroundColor: semantic.surface.inset,
      color: semantic.text.primary,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      marginTop: spacing.sm,
      fontSize: 16,
      minHeight: 48,
    } satisfies TextStyle,
  }));

  if (!LIFESTYLE_PRODUCT) {
    return <Field {...props} />;
  }

  const { style, ...rest } = props;
  return <Field {...rest} style={[mpStyles.input, style]} />;
}