import StoreConnecting from '@/components/StoreState/StoreConnecting';

// Home and shop can never be "not found", so a streaming fallback is safe here.
// The dynamic collection/product routes deliberately have no loading.js: a
// streamed shell would force a 200 before notFound() can set the status.
export default function Loading() {
  return <StoreConnecting />;
}
