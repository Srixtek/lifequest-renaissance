import { Redirect, Stack } from 'expo-router';
import { LIFESTYLE_PRODUCT } from '@/src/config/lifestyleProduct';

export default function KingdomLayout() {
  if (LIFESTYLE_PRODUCT) {
    return <Redirect href="/(tabs)/camp" />;
  }
  return <Stack screenOptions={{ headerShown: false }} />;
}