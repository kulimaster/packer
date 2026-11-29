import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { CoverField, type CoverFieldProps } from './cover-field';

const meta = {
  title: 'Features/CoverField',
  component: CoverField,
  parameters: { layout: 'centered' },
  decorators: [
    (Story) => (
      <div className="w-[min(36rem,calc(100vw-2rem))]">
        <Story />
      </div>
    ),
  ],
  args: { value: null, onChange: () => undefined },
} satisfies Meta<typeof CoverField>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Stav drží story, aby šlo vybírat a odebírat jako ve formuláři. */
function Stateful(props: Omit<CoverFieldProps, 'onChange'>) {
  const [value, setValue] = useState(props.value);
  return <CoverField {...props} value={value} onChange={setValue} />;
}

export const Empty: Story = {
  render: (args) => <Stateful {...args} />,
};

export const Selected: Story = {
  args: { value: 'asia-kyoto' },
  render: (args) => <Stateful {...args} />,
};

export const Open: Story = {
  args: { value: 'europe-alps', defaultOpen: true },
  render: (args) => <Stateful {...args} />,
};

export const Disabled: Story = {
  args: { value: 'trip-beach', disabled: true },
};

/** Fotka byla z registru odebrána – pole ukáže "bez fotky" a nespadne. */
export const UnknownCover: Story = {
  args: { value: 'removed-cover' },
};

export const LongLabel: Story = {
  args: { value: 'america-grand-canyon' },
  decorators: [
    (Story) => (
      <div className="w-72">
        <Story />
      </div>
    ),
  ],
};
