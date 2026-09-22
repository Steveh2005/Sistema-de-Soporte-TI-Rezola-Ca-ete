import net from 'node:net';

export async function assertPortAvailable(host, port) {
  await new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', () =>
      reject(new Error(`Backend dev no iniciado: ${host}:${port} ya está en uso.`)),
    );
    probe.listen(port, host, () => probe.close(resolve));
  });
}
