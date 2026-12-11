-- inbox_cleanup() je funkce triggeru (úklid příchozích e-mailů starších 30 dní) – přes API ji nikdo volat nemá (advisor 0028/0029).
revoke execute on function public.inbox_cleanup() from public, anon, authenticated;
