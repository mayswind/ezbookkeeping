import { describe, expect, it } from 'vitest';

import { IconType } from '@/core/icon.ts';
import { getIconType } from '@/lib/icon.ts';

describe('getIconType', () => {
    it('allows fixed icons alongside regular and custom accounts in the same selector', () => {
        expect(getIconType('account', 'fixed')).toBe('fixed');
        expect(getIconType('account', undefined)).toBe('account');
        expect(getIconType('account', IconType.System)).toBe('account');
        expect(getIconType('account', IconType.UserCustom)).toBe('user-custom');
    });
});
