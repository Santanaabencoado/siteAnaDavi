-- Rode DEPOIS de criar os dois usuários em Authentication > Users. Troque os e-mails.
insert into perfis (id, papel) select id, 'davi' from auth.users where email = 'davidellogo72@gmail.com';
insert into perfis (id, papel) select id, 'ana' from auth.users where email = 'ferraz_anna@hotmail.com';