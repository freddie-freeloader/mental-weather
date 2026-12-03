module Flowers.Button exposing (Tone(..), theme, view)

{-| Shared buttons.

@docs Tone, view, theme

-}

import Html exposing (Html, button, text)
import Html.Attributes exposing (class, type_)
import Html.Events exposing (onClick)


{-| Primary is moss. Ghost sits on the paper. Plain is a quiet outline.
-}
type Tone
    = Primary
    | Ghost
    | Plain


{-| A button. `view` sets `type="button"`. Pass other attributes after that.
-}
view : Tone -> List (Html.Attribute msg) -> List (Html msg) -> Html msg
view tone attrs children =
    button (type_ "button" :: class (toneClass tone) :: attrs) children


{-| The ink switch. Dark ink offers Light, and the other way around.
-}
theme : { dark : Bool, onPress : msg } -> Html msg
theme config =
    button [ type_ "button", class "btn btn-ghost theme-btn", onClick config.onPress ]
        [ text
            (if config.dark then
                "Light"

             else
                "Dark"
            )
        ]


toneClass : Tone -> String
toneClass tone =
    case tone of
        Primary ->
            "btn btn-primary"

        Ghost ->
            "btn btn-ghost"

        Plain ->
            "btn"
