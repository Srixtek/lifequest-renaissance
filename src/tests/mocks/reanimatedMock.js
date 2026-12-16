const { View, Text, Image, ScrollView } = require('react-native');

const noopAnim = { duration: () => ({ delay: () => noopAnim }) };

module.exports = {
  __esModule: true,
  default: {
    View,
    Text,
    Image,
    ScrollView,
    createAnimatedComponent: (c) => c,
  },
  FadeIn: noopAnim,
  FadeOut: noopAnim,
  FadeInDown: noopAnim,
  FadeInUp: noopAnim,
  FadeInRight: noopAnim,
  Layout: noopAnim,
  useSharedValue: (v) => ({ value: v }),
  useAnimatedStyle: () => ({}),
  withTiming: (v) => v,
  withSpring: (v) => v,
  withRepeat: (v) => v,
  Easing: { linear: (t) => t, bezier: () => (t) => t },
};