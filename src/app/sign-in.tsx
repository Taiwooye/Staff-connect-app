import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { Field, FormScreen } from '@/components/form-screen';
import { Button, PaletteProvider, T, tap } from '@/components/ui';
import { isEmail, signInWithEmail } from '@/lib/auth';
import { useStore } from '@/lib/store';
import { clientPalette as p } from '@/lib/theme';

export default function SignIn() {
  const { dispatch } = useStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const valid = isEmail(email) && password.length > 0;

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError('');
    const result = await signInWithEmail(email, password);
    setBusy(false);
    if ('error' in result) {
      tap('heavy');
      setError(result.error);
      return;
    }
    tap('success');
    dispatch({ type: 'reset' });
    dispatch({ type: 'setProfile', profile: result.profile });
    if (result.providerProfile) dispatch({ type: 'submitProvider', providerProfile: result.providerProfile });
    dispatch({ type: 'setRole', role: result.role });
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
  };

  return (
    <PaletteProvider palette={p}>
      <FormScreen
        title="Welcome back"
        subtitle="Sign in with the email and password you used to create your account."
        footer={<Button label="Sign in" disabled={!valid} loading={busy} onPress={submit} />}>
        <Field
          label="Email"
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            setError('');
          }}
          placeholder="you@example.com"
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="emailAddress"
          autoComplete="email"
        />
        <Field
          label="Password"
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            setError('');
          }}
          placeholder="Your password"
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="password"
          autoComplete="current-password"
          returnKeyType="go"
          onSubmitEditing={submit}
        />
        <Pressable onPress={() => setShowPassword((s) => !s)} hitSlop={8} style={{ alignSelf: 'flex-start' }}>
          <T variant="caption" color={p.accent}>
            {showPassword ? 'Hide password' : 'Show password'}
          </T>
        </Pressable>
        {error ? <T color={p.danger}>{error}</T> : null}
        <Pressable onPress={() => router.replace('/onboarding/role')} hitSlop={8} style={{ alignSelf: 'center', marginTop: 8 }}>
          <T variant="label" color={p.accent}>
            New to StaffConnect? Create an account
          </T>
        </Pressable>
      </FormScreen>
    </PaletteProvider>
  );
}
