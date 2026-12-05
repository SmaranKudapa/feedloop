import { ChannelForm } from '@/components/channel-form';

export default function NewChannel() {
  return (
    <div style={{ maxWidth: 720 }}>
      <h1>New channel</h1>
      <p className="muted" style={{ margin: '6px 0 24px' }}>Each channel has its own niche, twist, schedule and platform accounts. Add as many as you like.</p>
      <div className="panel"><ChannelForm /></div>
    </div>
  );
}
