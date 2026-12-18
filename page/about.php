<?php
use GT\DomTemplate\Binder;

function go(Binder $binder):void {
	$binder->bindKeyValue("pageTitle", "About Tendot | Tendot VPN");
	$binder->bindKeyValue("pageDescription", "Open-source VPN management from Bright Flair. Learn about Tendot’s hosted service, automatic certificate management and support.");
}
