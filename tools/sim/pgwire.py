"""Ελάχιστος client του πρωτοκόλλου PostgreSQL (simple query, trust auth, unix socket).
Δεν υπάρχει driver στο περιβάλλον και δεν γίνεται εγκατάσταση, οπότε τον γράφουμε εδώ."""
import socket, struct


class PgError(Exception):
    def __init__(self, fields):
        self.fields = fields
        super().__init__(fields.get('M', 'error'))

    @property
    def code(self):
        return self.fields.get('C')


def lit(v):
    """SQL literal για ασφαλή παρεμβολή τιμών (simple query protocol)."""
    if v is None:
        return 'null'
    if isinstance(v, bool):
        return 'true' if v else 'false'
    if isinstance(v, (int, float)):
        return repr(v)
    if isinstance(v, (list, tuple)):
        return 'array[' + ','.join(lit(x) for x in v) + ']'
    return "'" + str(v).replace("'", "''") + "'"


class Conn:
    def __init__(self, db, user='postgres', sock='/tmp/efelpg/.s.PGSQL.5432'):
        self.s = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.s.connect(sock)
        self.buf = b''
        params = b'user\0' + user.encode() + b'\0database\0' + db.encode() + b'\0client_encoding\0UTF8\0\0'
        body = struct.pack('!I', 196608) + params
        self.s.sendall(struct.pack('!I', len(body) + 4) + body)
        while True:
            t, payload = self._msg()
            if t == b'R':
                code = struct.unpack('!I', payload[:4])[0]
                if code != 0:
                    raise RuntimeError('auth method %d not supported' % code)
            elif t == b'E':
                raise PgError(self._fields(payload))
            elif t == b'Z':
                break

    def _recv(self, n):
        while len(self.buf) < n:
            chunk = self.s.recv(1 << 16)
            if not chunk:
                raise ConnectionError('closed')
            self.buf += chunk
        out, self.buf = self.buf[:n], self.buf[n:]
        return out

    def _msg(self):
        t = self._recv(1)
        ln = struct.unpack('!I', self._recv(4))[0]
        return t, self._recv(ln - 4)

    @staticmethod
    def _fields(payload):
        f = {}
        for part in payload.split(b'\0'):
            if part:
                f[chr(part[0])] = part[1:].decode('utf-8', 'replace')
        return f

    def query(self, sql):
        """Επιστρέφει λίστα από dict (τελευταίο resultset). Σε σφάλμα: PgError."""
        q = sql.encode('utf-8') + b'\0'
        self.s.sendall(b'Q' + struct.pack('!I', len(q) + 4) + q)
        cols, rows, err = None, [], None
        while True:
            t, p = self._msg()
            if t == b'T':
                n = struct.unpack('!H', p[:2])[0]
                i, cols = 2, []
                for _ in range(n):
                    j = p.index(b'\0', i)
                    name = p[i:j].decode()
                    i = j + 1 + 18
                    cols.append(name)
                rows = []
            elif t == b'D':
                n = struct.unpack('!H', p[:2])[0]
                i, vals = 2, []
                for _ in range(n):
                    ln = struct.unpack('!i', p[i:i + 4])[0]
                    i += 4
                    if ln < 0:
                        vals.append(None)
                    else:
                        vals.append(p[i:i + ln].decode('utf-8'))
                        i += ln
                rows.append(dict(zip(cols, vals)))
            elif t == b'E':
                err = PgError(self._fields(p))
            elif t == b'Z':
                if err:
                    raise err
                return rows
            # C, N, S, K: αγνοούνται

    def val(self, sql):
        r = self.query(sql)
        if not r:
            return None
        return next(iter(r[0].values()))

    def close(self):
        try:
            self.s.sendall(b'X' + struct.pack('!I', 4))
        finally:
            self.s.close()
