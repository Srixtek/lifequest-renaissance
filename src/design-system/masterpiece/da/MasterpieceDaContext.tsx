import { createContext, useContext, type ReactNode } from 'react';

export type MasterpieceDaVariant = 'atelier' | 'nocturne';

const MasterpieceDaContext = createContext<MasterpieceDaVariant>('atelier');

export function MasterpieceDaProvider({
  variant,
  children,
}: {
  variant: MasterpieceDaVariant;
  children: ReactNode;
}) {
  return <MasterpieceDaContext.Provider value={variant}>{children}</MasterpieceDaContext.Provider>;
}

export function useMasterpieceDaVariant(): MasterpieceDaVariant {
  return useContext(MasterpieceDaContext);
}