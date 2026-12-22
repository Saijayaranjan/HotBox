# Security

HotBox is an unofficial fork based on the T3 Code source code, kept up by one person.

If you find a security problem in HotBox, please open an issue that says you have one and asks for a
private way to share it. Leave the details out of the public issue.

If the problem is also in T3 Code itself, report it to T3 Tools through
[their security policy](https://github.com/pingdotgg/t3code/security).

HotBox runs coding agents and terminals with your user's own rights. It is not a sandbox. Only pair
devices you trust, and keep **Network access** off when you don't need it. The rules for who may
connect, and with what rights, are in [environment auth](docs/internals/04_environment-auth.md) and
[remote environments](docs/internals/05_remote.md).
