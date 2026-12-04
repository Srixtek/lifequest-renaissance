import { useEffect } from 'react';

export default {};
export const useRouter = () => ({ back: () => undefined, push: () => undefined });
export const useNavigation = () => ({ setOptions: () => undefined });
export const useLocalSearchParams = () => ({});
export const useFocusEffect = (cb: () => void | (() => void)) => {
  useEffect(() => {
    return cb();
  }, [cb]);
};
export const Stack = { Screen: () => null };
export const Tabs = { Screen: () => null };
export const Redirect = () => null;
export const Slot = () => null;