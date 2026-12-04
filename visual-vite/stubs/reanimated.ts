import { View, Text, Image, ScrollView } from 'react-native';

const noopAnim = { duration: () => ({}) };

export const FadeIn = noopAnim;
export const FadeOut = noopAnim;
export const FadeInDown = noopAnim;
export const FadeInUp = noopAnim;
export const Layout = noopAnim;
export const useSharedValue = (v: number) => ({ value: v });
export const useAnimatedStyle = () => ({});
export const withTiming = (v: number) => v;
export const withSpring = (v: number) => v;
export const withRepeat = (v: number) => v;
export const Easing = { linear: (t: number) => t, bezier: () => (t: number) => t };

const Animated = {
  View,
  Text,
  Image,
  ScrollView,
  createAnimatedComponent: <T>(c: T) => c,
};

export default Animated;