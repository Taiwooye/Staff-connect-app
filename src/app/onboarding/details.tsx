import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Field, FormScreen } from '@/components/form-screen';
import { Button, Chip, PaletteProvider, T, tap } from '@/components/ui';
import { isEmail, MIN_PASSWORD, signUpWithEmail } from '@/lib/auth';
import { launchLocations, launchStates, type LaunchState } from '@/lib/catalog';
import { useStore } from '@/lib/store';
import { clientPalette, providerPalette } from '@/lib/theme';

export default function DetailsScreen() {
  const { role, phone } = useLocalSearchParams<{ role: string; phone: string }>();
  const isProvider = role === 'provider';
  const { state, dispatch } = useStore();
  const [name, setName] = useState(state.profile?.name ?? '');
  const [st, setSt] = useState<LaunchState>((state.profile?.state as LaunchState) ?? 'Lagos');
  const [area, setArea] = useState(state.profile?.area ?? '');
  const [address, setAddress] = useState(state.profile?.address ?? '');
  const [landmark, setLandmark] = useState(state.profile?.landmark ?? '');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const valid =
    name.trim().length >= 2 && !!area && address.trim().length >= 6 && isEmail(email) && password.length >= MIN_PASSWORD;

  const finish = async () => {
    if (!valid || busy) return;
    const role = isProvider ? 'provider' : 'client';
    const profile = { name: name.trim(), phone: phone ?? '', state: st, area, address: address.trim(), landmark: landmark.trim() || undefined };
    setBusy(true);
    setError('');
    const result = await signUpWithEmail(email, password, role, profile);
    setBusy(false);
    if (result.error) {
      tap('heavy');
      setError(result.error);
      return;
    }
    dispatch({ type: 'setProfile', profile });
    dispatch({ type: 'setRole', role });
    if (router.canDismiss()) router.dismissAll();
    router.replace(isProvider ? '/onboarding/provider' : '/onboarding/needs');
  };

  return (
    <PaletteProvider palette={isProvider ? providerPalette : clientPalette}>
      <FormScreen
        title={isProvider ? 'Tell clients who you are' : 'Nice to meet you'}
        subtitle={
          isProvider
            ? 'Use your real first and last name. Clients see your first name and initial.'
            : 'We use your area to find help close to you.'
        }
        step={3}
        total={5}
        footer={<Button label="Create account" disabled={!valid} loading={busy} onPress={finish} />}>
        <Field label="Full name" value={name} onChangeText={setName} placeholder="e.g. Ada Obi" autoFocus autoCapitalize="words" />
        <View style={{ gap: 10 }}>
          <T variant="caption" muted>
            State
          </T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {launchStates.map((s) => (
              <Chip
                key={s}
                label={s}
                selected={st === s}
                onPress={() => {
                  setSt(s);
                  setArea('');
                }}
              />
            ))}
          </View>
        </View>
        <View style={{ gap: 10 }}>
          <T variant="caption" muted>
            {isProvider ? 'Where you live' : 'Your area'}
          </T>
          <T variant="caption" muted>
            We’re starting in these areas of Lagos and Oyo, with more on the way.
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {launchLocations[st].map((a) => (
              <Chip key={a} label={a} selected={area === a} onPress={() => setArea(a)} icon="location-outline" />
            ))}
          </View>
        </View>
        <Field
          label={isProvider ? 'Home address' : 'Street address'}
          value={address}
          onChangeText={setAddress}
          placeholder="e.g. 12 Admiralty Way"
          autoCapitalize="words"
          textContentType="fullStreetAddress"
          autoComplete="street-address"
        />
        <Field label="Nearest landmark (optional)" value={landmark} onChangeText={setLandmark} placeholder="e.g. Opposite the filling station" />
        <Field
          label="Email"
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            setError('');
          }}
          placeholder="you@example.com"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="emailAddress"
          autoComplete="email"
        />
        <Field
          label={`Password (at least ${MIN_PASSWORD} characters)`}
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            setError('');
          }}
          placeholder="Create a password"
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="newPassword"
          autoComplete="new-password"
        />
        <T variant="caption" muted>
          You’ll use this email and password to sign in.
        </T>
        {error ? <T color={(isProvider ? providerPalette : clientPalette).danger}>{error}</T> : null}
        <T variant="caption" muted>
          {isProvider
            ? 'StaffConnect keeps your home address on record for everyone’s safety. Clients never see it.'
            : 'StaffConnect keeps your address on record for everyone’s safety. A pro only sees it after accepting your job.'}
        </T>
      </FormScreen>
    </PaletteProvider>
  );
}
