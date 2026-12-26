import type { TextInputProps } from 'react-native';

/** The keyboard for a web address, which doesn't start it with a capital letter. */
export const LINK_INPUT: TextInputProps = { inputMode: 'url', autoCapitalize: 'none' };
