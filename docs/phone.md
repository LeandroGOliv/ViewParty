# Testar no celular

No celular, `localhost` é o próprio celular, e os navegadores só liberam a câmera em
HTTPS. Este modo abre o app de desenvolvimento para a rede local, em HTTPS.

```sh
pnpm dev:phone
```

O comando mostra o endereço para abrir, prepara um certificado para ele em `.phone`
(válido por 90 dias, fora dos commits) e reinicia o LiveKit para que o celular possa
receber vídeo. Use só em uma rede de confiança: as chaves de desenvolvimento do LiveKit
são públicas.

Se ele escolher o endereço errado, como acontece com uma VPN, defina `PHONE_ADDRESS` com o
endereço do computador na rede do celular. Mudar de endereço gera outro certificado.

## Confiar no certificado

Abra no celular o endereço do `authority.crt` que o comando mostra e aceite o aviso.

- **iPhone**: permita o download. Em Ajustes, abra o perfil baixado e instale. Depois, em
  Geral, Sobre, Certificados Confiáveis, ative-o.
- **Android**: nas configurações de segurança, procure a instalação de um certificado de
  CA e escolha o arquivo. O Chrome também deixa passar pelo aviso sem instalar.

Remova o certificado do celular quando terminar os testes.

## Se o celular não abrir a página

O Windows pode estar bloqueando. Libere o Node.js no firewall para redes privadas e confira
se a rede do computador está definida como privada. O vídeo usa as portas 7881 (TCP) e 7882
(UDP) do Docker.

## Encerrar

Pare com `Ctrl+C` e rode `pnpm livekit` para tirar o LiveKit da rede. Se uma porta ainda
estiver em uso, rode `pnpm livekit:stop`, espere alguns segundos e inicie de novo.

## Android por USB

Com a depuração USB ativada e o `adb` instalado, o `localhost` do celular pode chegar ao
computador sem certificado. Isto ainda não foi testado:

```sh
adb reverse tcp:5173 tcp:5173
adb reverse tcp:7880 tcp:7880
adb reverse tcp:7881 tcp:7881
```

Depois rode `pnpm livekit` e `pnpm dev`, e abra <http://localhost:5173> no celular.
