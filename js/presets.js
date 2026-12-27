(function (root) {
  "use strict";

  var PRESETS = [
    {
      name: "SemVer 2.0",
      description: "Versão semântica MAJOR.MINOR.PATCH com pré-lançamento opcional.",
      pattern: "^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)(?:-([0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*))?$",
      flags: "gm",
      sample: "1.0.0\n2.14.3-beta.1\n01.2.3\n1.2",
      mustMatch: ["1.0.0", "2.14.3-beta.1", "0.0.1"],
      mustNotMatch: ["01.2.3", "1.2", "v1.0.0"]
    },
    {
      name: "Data ISO-8601",
      description: "Data e hora no formato YYYY-MM-DDTHH:MM:SSZ.",
      pattern: "^(\\d{4})-(\\d{2})-(\\d{2})T(\\d{2}):(\\d{2}):(\\d{2})(Z|[+-]\\d{2}:\\d{2})$",
      flags: "gm",
      sample: "2026-12-27T04:39:18Z\n2026-05-10T12:00:00-03:00\n27/12/2026",
      mustMatch: ["2026-12-27T04:39:18Z", "2026-05-10T12:00:00-03:00"],
      mustNotMatch: ["27/12/2026", "2026-12-27"]
    },
    {
      name: "UUID v4",
      description: "Identificador único universal versão 4.",
      pattern: "^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$",
      flags: "gim",
      sample: "550e8400-e29b-41d4-a716-446655440000\n123e4567-e89b-12d3-a456-426614174000",
      mustMatch: ["550e8400-e29b-41d4-a716-446655440000"],
      mustNotMatch: ["123e4567-e89b-12d3-a456-426614174000", "uuid-invalido"]
    },
    {
      name: "IPv4",
      description: "Endereço IPv4 válido com octetos de 0 a 255.",
      pattern: "^((25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)$",
      flags: "gm",
      sample: "192.168.0.1\n127.0.0.1\n256.10.0.1\n10.0.0",
      mustMatch: ["192.168.0.1", "127.0.0.1", "255.255.255.0"],
      mustNotMatch: ["256.10.0.1", "10.0.0"]
    },
    {
      name: "CPF (formato)",
      description: "Valida apenas a máscara 000.000.000-00 (sem dígito verificador).",
      pattern: "^(\\d{3})\\.(\\d{3})\\.(\\d{3})-(\\d{2})$",
      flags: "gm",
      sample: "123.456.789-01\n12345678901\n12.345.678-90",
      mustMatch: ["123.456.789-01"],
      mustNotMatch: ["12345678901", "12.345.678-90"]
    },
    {
      name: "Log Nginx",
      description: "Extrai IP, método, rota e status de linha de acesso Nginx.",
      pattern: "^(\\S+) \\S+ \\S+ \\[[^\\]]+\\] \"(GET|POST|PUT|DELETE|PATCH) (\\S+) HTTP/\\d\\.\\d\" (\\d{3})",
      flags: "gm",
      sample: "10.0.0.12 - - [27/Dec/2026:04:39:18 +0000] \"GET /api/health HTTP/1.1\" 200 15\n10.0.0.13 - - [27/Dec/2026:04:40:01 +0000] \"POST /login HTTP/1.1\" 401 42",
      mustMatch: ["10.0.0.12 - - [27/Dec/2026:04:39:18 +0000] \"GET /api/health HTTP/1.1\" 200"],
      mustNotMatch: ["linha invalida de log"]
    },
    {
      name: "Slug URL",
      description: "Identificador amigável para URLs em minúsculas com hífens.",
      pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$",
      flags: "gm",
      sample: "meu-post-2026\n-invalido\nCom-Maiuscula\nsimples",
      mustMatch: ["meu-post-2026", "simples"],
      mustNotMatch: ["-invalido", "Com-Maiuscula", "duplo--hifen"]
    },
    {
      name: "Cor Hexadecimal",
      description: "Cores CSS #RGB ou #RRGGBB.",
      pattern: "^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$",
      flags: "gm",
      sample: "#fff\n#0f766e\n#12345\n0f766e",
      mustMatch: ["#fff", "#0f766e"],
      mustNotMatch: ["#12345", "0f766e"]
    },
    {
      name: "E-mail básico",
      description: "Validação prática para formulários simples.",
      pattern: "^([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})$",
      flags: "gm",
      sample: "carlos@exemplo.com.br\nsem-arroba.com\na@b",
      mustMatch: ["carlos@exemplo.com.br"],
      mustNotMatch: ["sem-arroba.com", "a@b"]
    },
    {
      name: "Exemplo ReDoS (evitar)",
      description: "Padrão clássico com quantificadores aninhados para testar o detector estático.",
      pattern: "^(a+)+$",
      flags: "gm",
      sample: "aaaa\naaaab",
      mustMatch: ["aaaa"],
      mustNotMatch: ["aaaab"]
    }
  ];

  root.RegexLab = root.RegexLab || {};
  root.RegexLab.PRESETS = PRESETS;
})(typeof window !== "undefined" ? window : globalThis);
