import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { registerI18n, resetI18nRegistry } from '@videojs/core/i18n';
import type { MediaAudioTrack } from '@videojs/media';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { AudioTrackRadioGroup } from '..';
import { I18nProvider } from '../../../i18n';
import { PlayerContextProvider } from '../../../player/context';
import { createPlayerWrapper } from '../../../testing/mocks';
import { Menu } from '../../menu';
import { PlaybackRateRadioGroup } from '../../playback-rate-radio-group';

afterEach(() => {
  resetI18nRegistry();
  cleanup();
});

const defaultAudioTrackList: MediaAudioTrack[] = [
  { id: '0', kind: 'main', label: 'English', language: 'en', enabled: true },
  { id: '1', kind: 'alternative', label: 'Spanish', language: 'es', enabled: false },
];

function renderAudioTrackRadioGroup({
  audioTrackList = defaultAudioTrackList,
  selectAudioTrack = vi.fn(),
  locale,
  group,
}: {
  audioTrackList?: MediaAudioTrack[];
  selectAudioTrack?: (value: string) => void;
  locale?: string;
  group?: React.ReactNode;
} = {}) {
  const { Wrapper } = createPlayerWrapper({ audioTrackList, selectAudioTrack });
  const content = (
    <Menu.Root defaultOpen>
      <AudioTrackRadioGroup.Root>
        <Menu.Popup>
          <Menu.Content>
            {group ?? <AudioTrackRadioGroup.Options renderItem={(props) => <Menu.RadioItem {...props} />} />}
          </Menu.Content>
        </Menu.Popup>
      </AudioTrackRadioGroup.Root>
    </Menu.Root>
  );

  render(locale ? <I18nProvider locale={locale}>{content}</I18nProvider> : content, { wrapper: Wrapper });

  return { selectAudioTrack };
}

function renderAudioSubmenu(audioTrackList: MediaAudioTrack[]) {
  const createContent = (audioTrackList: MediaAudioTrack[]) => (
    <PlayerContextProvider
      value={
        createPlayerWrapper({
          audioTrackList,
          selectAudioTrack: vi.fn(),
          playbackRates: [1, 2],
          playbackRate: 1,
          playbackRateAvailability: 'available',
          setPlaybackRate: vi.fn(),
        }).value
      }
    >
      <I18nProvider>
        <Menu.Root defaultOpen>
          <Menu.Popup>
            <Menu.Content>
              <Menu.Root>
                <AudioTrackRadioGroup.Root>
                  <Menu.Trigger>Audio</Menu.Trigger>
                  <Menu.Content>
                    <AudioTrackRadioGroup.Options renderItem={(props) => <Menu.RadioItem {...props} />} />
                  </Menu.Content>
                </AudioTrackRadioGroup.Root>
              </Menu.Root>
              <Menu.Root>
                <PlaybackRateRadioGroup.Root>
                  <Menu.Trigger>Speed</Menu.Trigger>
                  <Menu.Content>
                    <PlaybackRateRadioGroup.Options renderItem={(props) => <Menu.RadioItem {...props} />} />
                  </Menu.Content>
                </PlaybackRateRadioGroup.Root>
              </Menu.Root>
            </Menu.Content>
          </Menu.Popup>
        </Menu.Root>
      </I18nProvider>
    </PlayerContextProvider>
  );
  const { rerender } = render(createContent(audioTrackList));

  return { setAudioTrackList: (audioTrackList: MediaAudioTrack[]) => rerender(createContent(audioTrackList)) };
}

describe('AudioTrackRadioGroup', () => {
  it('renders generated radio item props and option state', () => {
    const states: AudioTrackRadioGroup.ItemState[] = [];

    renderAudioTrackRadioGroup({
      group: (
        <AudioTrackRadioGroup.Options
          renderItem={(props, state) => {
            states.push(state);
            return <Menu.RadioItem {...props} />;
          }}
        />
      ),
    });

    const english = screen.getByRole('menuitemradio', { name: 'English' });
    const spanish = screen.getByRole('menuitemradio', { name: 'Spanish' });

    expect(english.getAttribute('data-track')).toBe('0');
    expect(english.getAttribute('aria-checked')).toBe('true');
    expect(spanish.getAttribute('data-track')).toBe('1');
    expect(spanish.getAttribute('aria-checked')).toBe('false');
    expect(states.slice(-2)).toEqual([
      expect.objectContaining({ value: '0', label: 'English', checked: true }),
      expect.objectContaining({ value: '1', label: 'Spanish', checked: false }),
    ]);
  });

  it('selects an audio track', () => {
    const selectAudioTrack = vi.fn();

    renderAudioTrackRadioGroup({ selectAudioTrack });

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Spanish' }));

    expect(selectAudioTrack).toHaveBeenCalledWith('1');
  });

  it('exposes group state through attributes and callbacks', () => {
    const ref = createRef<HTMLDivElement>();

    renderAudioTrackRadioGroup({
      group: (
        <AudioTrackRadioGroup.Options
          ref={ref}
          data-testid="group"
          className={(state) => `audio-${state.availability}`}
          renderItem={(props) => <Menu.RadioItem {...props} />}
        />
      ),
    });

    const group = screen.getByTestId('group');

    expect(ref.current).toBe(group);
    expect(group.classList.contains('audio-available')).toBe(true);
    expect(group.getAttribute('aria-label')).toBe('Audio');
    expect(group.getAttribute('data-audio-track')).toBe('0');
    expect(group.getAttribute('data-availability')).toBe('available');
    expect(group.hasAttribute('data-disabled')).toBe(false);
    expect(group.hidden).toBe(false);
  });

  it('hides and disables the group when track selection is unavailable', () => {
    renderAudioTrackRadioGroup({ audioTrackList: [defaultAudioTrackList[0]!] });

    const group = document.querySelector<HTMLElement>('[role="group"]');

    expect(group).toBeTruthy();
    expect(group?.hidden).toBe(true);
    expect(group?.getAttribute('aria-disabled')).toBe('true');
    expect(group?.hasAttribute('data-disabled')).toBe(true);
    expect(group?.hasAttribute('data-hidden')).toBe(true);
    expect(group?.getAttribute('data-availability')).toBe('unavailable');
  });

  it('supports custom group and item roots', () => {
    renderAudioTrackRadioGroup({
      group: (
        <AudioTrackRadioGroup.Options
          render={(props, state) => <section {...props} data-value={state.value} />}
          renderItem={(props, state) => (
            <Menu.RadioItem {...props}>
              <span>{state.label}</span>
              <Menu.ItemIndicator checked={state.checked}>✓</Menu.ItemIndicator>
            </Menu.RadioItem>
          )}
        />
      ),
    });

    const group = screen.getByRole('group', { name: 'Audio' });

    expect(group.tagName).toBe('SECTION');
    expect(group.getAttribute('data-value')).toBe('0');
    expect(screen.getByRole('menuitemradio', { name: 'English' }).querySelector('[aria-hidden="true"]')).toBeTruthy();
    expect(screen.getByRole('menuitemradio', { name: 'Spanish' })).toBeTruthy();
  });

  it('translates the default accessible label', () => {
    registerI18n('xx', { 'menu.audio': 'Audio translated' });
    renderAudioTrackRadioGroup({ locale: 'xx' });

    expect(screen.getByRole('group', { name: 'Audio translated' })).toBeTruthy();
  });

  it('lets explicit labeling override the default label', () => {
    renderAudioTrackRadioGroup({
      group: (
        <>
          <span id="audio-label">Choose audio</span>
          <AudioTrackRadioGroup.Options
            aria-labelledby="audio-label"
            renderItem={(props) => <Menu.RadioItem {...props} />}
          />
        </>
      ),
    });

    const group = screen.getByRole('group', { name: 'Choose audio' });

    expect(group.hasAttribute('aria-label')).toBe(false);
  });

  it('focuses the checked option when the focused track is removed', async () => {
    const french: MediaAudioTrack = { id: '2', kind: 'alternative', label: 'French', language: 'fr', enabled: false };
    const { setAudioTrackList } = renderAudioSubmenu([...defaultAudioTrackList, french]);

    fireEvent.click(screen.getByRole('menuitem', { name: 'Audio' }));

    const english = await screen.findByRole('menuitemradio', { name: 'English' });

    await waitFor(() => expect(document.activeElement).toBe(english));
    screen.getByRole('menuitemradio', { name: 'French' }).focus();

    setAudioTrackList(defaultAudioTrackList);

    await waitFor(() => expect(document.activeElement).toBe(english));
    expect(english.getAttribute('data-highlighted')).toBe('');
  });

  it.each(['English', 'Spanish'])(
    'returns focus to the parent menu when the list drops below two tracks with %s focused',
    async (name) => {
      const { setAudioTrackList } = renderAudioSubmenu(defaultAudioTrackList);

      fireEvent.click(screen.getByRole('menuitem', { name: 'Audio' }));

      const english = await screen.findByRole('menuitemradio', { name: 'English' });

      await waitFor(() => expect(document.activeElement).toBe(english));
      screen.getByRole('menuitemradio', { name }).focus();

      setAudioTrackList([defaultAudioTrackList[0]!]);

      await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Speed' })));
    }
  );
});
