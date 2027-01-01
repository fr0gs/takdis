import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * APP_VARIANT decides which of the two apps this is. It changes the package name, and so the
 * native fingerprint: eas.json, CI and `eas update` must all use the same value.
 * `src/config/variants.test.ts` checks that they do.
 *
 * The app used to be called Portfolio. The package names have to stay: Android would install another
 * name as a separate app, without the investments.
 */
const VARIANTS = {
  development: {
    name: 'Kogu Dev',
    package: 'com.fr0gs.portfolio.dev',
    scheme: 'portfolio-dev',
    icon: './assets/images/icon-dev.png',
    iconBackground: '#8a3a00',
  },
  production: {
    name: 'Kogu',
    package: 'com.fr0gs.portfolio',
    scheme: 'portfolio',
    icon: './assets/images/icon.png',
    iconBackground: '#0f4a96',
  },
} as const;

type Variant = keyof typeof VARIANTS;

function isVariant(value: string): value is Variant {
  return Object.hasOwn(VARIANTS, value);
}

function currentVariant(): Variant {
  // An unset variant is the development app, so a forgotten variable can never touch production.
  const value = process.env.APP_VARIANT || 'development';
  if (!isVariant(value)) {
    throw new Error(
      `APP_VARIANT is "${value}". Use one of: ${Object.keys(VARIANTS).join(', ')}.`,
    );
  }
  return value;
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const variant = VARIANTS[currentVariant()];

  return {
    ...config,
    name: variant.name,
    slug: config.slug ?? 'portfolio',
    scheme: variant.scheme,
    icon: variant.icon,
    android: {
      ...config.android,
      package: variant.package,
      adaptiveIcon: {
        ...config.android?.adaptiveIcon,
        backgroundColor: variant.iconBackground,
      },
    },
  };
};
