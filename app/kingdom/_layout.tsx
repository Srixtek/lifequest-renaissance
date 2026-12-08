import { Redirect, Stack } from 'expo-router';
import { LIFESTYLE_PRODUCT } from '@/src/config/lifestyleProduct';

export default function KingdomLayout() {
  if (LIFESTYLE_PRODUCT) {
    return <Redirect href="/(tabs)/camp" />;
  }
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="arena" />
      <Stack.Screen name="bastion" />
      <Stack.Screen name="campaign" />
      <Stack.Screen name="combat" />
      <Stack.Screen name="forge" />
      <Stack.Screen name="remparts" />
      <Stack.Screen name="training" />
    </Stack>
  );
}