import Seo from '@/components/Seo/Seo';

export default function AccountPage() {
  return (
    <>
      <Seo
        title="My Account"
        description="Manage your Sufiyana Threads account."
        path="/account"
        noindex
      />
      <h1>Account page</h1>
    </>
  );
}
