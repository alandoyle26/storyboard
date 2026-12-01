type Params = Promise<{ id: string }>;

export default async function UserPage({ params }: { params: Params }) {
  const { id } = await params;
  return (
    <div>
      <h1>User {id}</h1>
      <p>Dynamic segment filled by the sandbox concrete-URL helper.</p>
    </div>
  );
}
