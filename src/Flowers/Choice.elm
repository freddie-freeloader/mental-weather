module Flowers.Choice exposing (view)

{-| A pressed-or-not choice, such as when a letter should open.

@docs view

-}

import Html exposing (Html, button, text)
import Html.Attributes exposing (attribute, class, type_)
import Html.Events exposing (onClick)


{-| `pressed` sets `aria-pressed`.
-}
view : { label : String, pressed : Bool, onPress : msg } -> Html msg
view config =
    button
        [ type_ "button"
        , class "choice"
        , attribute "aria-pressed"
            (if config.pressed then
                "true"

             else
                "false"
            )
        , onClick config.onPress
        ]
        [ text config.label ]
