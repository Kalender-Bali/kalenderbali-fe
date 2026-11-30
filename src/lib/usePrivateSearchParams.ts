import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/** Import legacy input once per history entry and replace that entry with its public URL. */
export function usePrivateSearchParams<T>(
  privateKeys: readonly string[],
  readPrivateInput: (params: URLSearchParams) => T,
) {
  const { search, hash, key, state } = useLocation();
  const navigate = useNavigate();
  const [searchParams, legacyParams] = useMemo(() => {
    const params = new URLSearchParams(search);
    if (!privateKeys.some(name => params.has(name))) return [params, null] as const;

    const publicParams = new URLSearchParams(params);
    privateKeys.forEach(name => publicParams.delete(name));
    return [publicParams, params] as const;
  }, [search, privateKeys]);

  const [privateInput, setPrivateInput] = useState(() => readPrivateInput(legacyParams ?? searchParams));
  const [importedKey, setImportedKey] = useState(key);
  if (legacyParams && importedKey !== key) {
    setImportedKey(key);
    setPrivateInput(readPrivateInput(legacyParams));
  }

  const setSearchParams = useCallback((params: URLSearchParams, replace = false) => {
    void navigate({ search: params.toString(), hash }, { replace, state });
  }, [navigate, hash, state]);

  const replacedKey = useRef<string | null>(null);
  useEffect(() => {
    if (!legacyParams || replacedKey.current === key) return;
    replacedKey.current = key;
    setSearchParams(searchParams, true);
  }, [key, legacyParams, searchParams, setSearchParams]);

  return [privateInput, setPrivateInput, searchParams, setSearchParams] as const;
}
