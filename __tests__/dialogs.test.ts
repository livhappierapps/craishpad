const mockAlert = jest.fn();
jest.mock('react-native', () => ({
  Platform: { OS: (globalThis as any).__TEST_OS ?? 'ios' },
  Alert: { alert: (...args: unknown[]) => mockAlert(...args) },
}));

type Dialogs = typeof import('@/services/ui/dialogs');

function load(os: 'ios' | 'web'): Dialogs {
  let mod: Dialogs | undefined;
  jest.isolateModules(() => {
    jest.doMock('react-native', () => ({
      Platform: { OS: os },
      Alert: { alert: (...args: unknown[]) => mockAlert(...args) },
    }));
    mod = require('@/services/ui/dialogs');
  });
  return mod!;
}

describe('cross-platform dialogs (no button does nothing)', () => {
  beforeEach(() => mockAlert.mockReset());

  it('uses the native Alert on iOS', () => {
    const onConfirm = jest.fn();
    load('ios').confirmAction('Delete?', 'Sure?', { confirmLabel: 'Delete', onConfirm });
    expect(mockAlert).toHaveBeenCalledTimes(1);
    const buttons = mockAlert.mock.calls[0][2] as { text: string; onPress?: () => void }[];
    expect(buttons.map((b) => b.text)).toEqual(['Cancel', 'Delete']);
    expect(onConfirm).not.toHaveBeenCalled();
    buttons[1].onPress?.();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('uses the browser confirm on web, where Alert.alert is a no-op', () => {
    const g = globalThis as any;
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    g.confirm = jest.fn(() => true);
    load('web').confirmAction('Delete?', 'Sure?', { confirmLabel: 'Delete', onConfirm, onCancel });
    expect(g.confirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(mockAlert).not.toHaveBeenCalled();

    g.confirm = jest.fn(() => false);
    load('web').confirmAction('Delete?', 'Sure?', { confirmLabel: 'Delete', onConfirm, onCancel });
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('never confirms on web when no confirm dialog exists', () => {
    const g = globalThis as any;
    delete g.confirm;
    const onConfirm = jest.fn();
    load('web').confirmAction('Delete?', 'Sure?', { confirmLabel: 'Delete', onConfirm });
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('shows notices on web through window.alert', () => {
    const g = globalThis as any;
    g.alert = jest.fn();
    load('web').notify('Update not applied', 'Reason');
    expect(g.alert).toHaveBeenCalledWith('Update not applied\n\nReason');
    load('ios').notify('Title', 'Body');
    expect(mockAlert).toHaveBeenCalledWith('Title', 'Body');
  });
});
